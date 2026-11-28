package com.bhejafry.service

import com.bhejafry.config.AppProperties
import com.bhejafry.domain.Subscription
import com.bhejafry.domain.SubscriptionRepository
import com.bhejafry.domain.User
import com.bhejafry.domain.UserRepository
import com.bhejafry.web.ApiException
import com.google.auth.oauth2.GoogleCredentials
import com.stripe.Stripe
import com.stripe.exception.SignatureVerificationException
import com.stripe.model.Customer
import com.stripe.model.Event
import com.stripe.model.StripeObject
import com.stripe.model.checkout.Session
import com.stripe.net.Webhook
import com.stripe.param.CustomerCreateParams
import com.stripe.param.checkout.SessionCreateParams
import groovy.json.JsonSlurper
import groovy.util.logging.Slf4j
import org.springframework.http.HttpStatus
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

import java.net.http.HttpClient
import java.net.http.HttpRequest
import java.net.http.HttpResponse
import java.time.Duration
import java.time.Instant

/**
 * Premium = the latest currentPeriodEnd over the user's ACTIVE subscriptions, whatever the provider:
 * STRIPE (web), GOOGLE (Android, Play Billing) or DEV (fake purchases while billing.dev-mode is on).
 */
@Slf4j
@Service
class BillingService {
    private final AppProperties props
    private final UserRepository users
    private final SubscriptionRepository subs
    private final UserService userService
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build()

    BillingService(AppProperties props, UserRepository users, SubscriptionRepository subs, UserService userService) {
        this.props = props
        this.users = users
        this.subs = subs
        this.userService = userService
    }

    Map config() {
        def b = props.billing
        [
            devMode: b.devMode, stripeEnabled: b.stripe.enabled && b.plans.any { it.stripePriceId }, googleEnabled: b.google.enabled,
            plans: b.plans.collect { [id: it.id, label: it.label, price: it.price, interval: it.interval, googleProductId: it.googleProductId] },
        ]
    }

    private AppProperties.Plan plan(String id) {
        props.billing.plan(id) ?: { throw ApiException.badRequest('Unknown plan.') }()
    }

    // ---------------- dev (fake) purchases ----------------
    private void requireDev() {
        if (!props.billing.devMode) throw ApiException.notFound('Not found')
    }

    @Transactional
    Map devActivate(Long userId, String planId) {
        requireDev()
        def p = plan(planId)
        User u = userService.get(userId)
        Instant from = u.premium ? u.premiumUntil : Instant.now()
        upsert(u.id, 'DEV', "dev-${u.id}-${System.currentTimeMillis()}", p.id, 'ACTIVE', from + Duration.ofDays(p.days))
        userService.view(recompute(u))
    }

    @Transactional
    Map devCancel(Long userId) {
        requireDev()
        User u = userService.get(userId)
        subs.findByUserId(u.id).findAll { it.status == 'ACTIVE' }.each {
            it.status = 'CANCELED'; it.currentPeriodEnd = Instant.now(); it.updatedAt = Instant.now(); subs.save(it)
        }
        userService.view(recompute(u))
    }

    // ---------------- Stripe (web) ----------------
    Map stripeCheckout(Long userId, String planId) {
        def s = props.billing.stripe
        def p = plan(planId)
        if (!s.enabled || !p.stripePriceId) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, 'STRIPE_DISABLED', 'Card payments are not set up yet.')
        }
        Stripe.apiKey = s.secretKey
        User u = userService.get(userId)
        if (!u.stripeCustomerId) {
            Customer c = Customer.create(CustomerCreateParams.builder().setEmail(u.email).setName(u.name)
                .putMetadata('userId', u.id.toString()).build())
            u.stripeCustomerId = c.id
            users.save(u)
        }
        String base = props.baseUrl.replaceAll('/+$', '')
        Session session = Session.create(SessionCreateParams.builder()
            .setMode(SessionCreateParams.Mode.SUBSCRIPTION)
            .setCustomer(u.stripeCustomerId)
            .setClientReferenceId(u.id.toString())
            .addLineItem(SessionCreateParams.LineItem.builder().setPrice(p.stripePriceId).setQuantity(1L).build())
            .setSuccessUrl("${base}/#/premium?status=success".toString())
            .setCancelUrl("${base}/#/premium?status=cancelled".toString())
            .build())
        [url: session.url]
    }

    @Transactional
    void stripeWebhook(String payload, String signature) {
        def s = props.billing.stripe
        if (!s.enabled) throw ApiException.notFound('Not found')
        Event event
        try {
            event = Webhook.constructEvent(payload, signature, s.webhookSecret)
        } catch (SignatureVerificationException e) {
            throw ApiException.badRequest('Bad signature')
        }
        Stripe.apiKey = s.secretKey
        StripeObject obj = event.dataObjectDeserializer.object.orElseGet { event.dataObjectDeserializer.deserializeUnsafe() }
        switch (event.type) {
            case 'checkout.session.completed':
                Session cs = (Session) obj
                if (cs.subscription) applyStripe(com.stripe.model.Subscription.retrieve(cs.subscription), cs.clientReferenceId)
                break
            case ['customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted']:
                applyStripe((com.stripe.model.Subscription) obj, null)
                break
            default:
                log.debug('Ignoring Stripe event {}', event.type)
        }
    }

    private void applyStripe(com.stripe.model.Subscription ss, String clientReferenceId) {
        User u = clientReferenceId ? users.findById(clientReferenceId as Long).orElse(null) : null
        u = u ?: users.findByStripeCustomerId(ss.customer).orElse(null)
        if (u == null) { log.warn('Stripe subscription {} has no matching user', ss.id); return }
        String priceId = ss.items?.data?.find()?.price?.id
        String planId = props.billing.planForStripePrice(priceId)?.id ?: 'monthly'
        String status = ss.status in ['active', 'trialing'] ? 'ACTIVE' : ss.status == 'canceled' ? 'CANCELED' : ss.status.toUpperCase()
        Instant end = ss.currentPeriodEnd ? Instant.ofEpochSecond(ss.currentPeriodEnd) : null
        upsert(u.id, 'STRIPE', ss.id, planId, status, end)
        recompute(u)
    }

    // ---------------- Google Play (Android) ----------------
    @Transactional
    Map googleVerify(Long userId, String productId, String purchaseToken) {
        if (!productId || !purchaseToken) throw ApiException.badRequest('productId and purchaseToken are required.')
        def p = props.billing.planForGoogleProduct(productId)
        if (p == null) throw ApiException.badRequest('Unknown product.')
        def existing = subs.findFirstByProviderAndExternalId('GOOGLE', purchaseToken).orElse(null)
        if (existing && existing.userId != userId) {
            throw new ApiException(HttpStatus.CONFLICT, 'PURCHASE_IN_USE', 'This purchase belongs to another account.')
        }
        User u = userService.get(userId)
        def g = props.billing.google
        if (!g.enabled) {
            if (!props.billing.devMode) {
                throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, 'GOOGLE_DISABLED', 'Play purchases cannot be verified yet.')
            }
            // dev only: trust the token so the purchase flow can be exercised without a Play Console service account
            upsert(u.id, 'GOOGLE', purchaseToken, p.id, 'ACTIVE', Instant.now() + Duration.ofDays(p.days))
            return userService.view(recompute(u))
        }
        String access = googleAccessToken()
        String base = "https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${enc(g.packageName)}/purchases"
        def res = http.send(HttpRequest.newBuilder(URI.create("${base}/subscriptionsv2/tokens/${enc(purchaseToken)}"))
            .header('Authorization', "Bearer ${access}").timeout(Duration.ofSeconds(15)).GET().build(), HttpResponse.BodyHandlers.ofString())
        if (res.statusCode() != 200) {
            log.warn('Play verification failed: {} {}', res.statusCode(), res.body())
            throw new ApiException(HttpStatus.BAD_REQUEST, 'INVALID_PURCHASE', 'Google Play could not confirm this purchase.')
        }
        Map body = new JsonSlurper().parseText(res.body()) as Map
        Map line = (body.lineItems as List<Map>)?.find { it.productId == productId }
        if (line == null) throw new ApiException(HttpStatus.BAD_REQUEST, 'INVALID_PURCHASE', 'Purchase does not match the product.')
        String state = body.subscriptionState
        boolean active = state in ['SUBSCRIPTION_STATE_ACTIVE', 'SUBSCRIPTION_STATE_IN_GRACE_PERIOD', 'SUBSCRIPTION_STATE_CANCELED']
        Instant expiry = line.expiryTime ? Instant.parse(line.expiryTime as String) : null
        String status = active && expiry?.isAfter(Instant.now()) ? 'ACTIVE' : state?.replace('SUBSCRIPTION_STATE_', '') ?: 'EXPIRED'
        upsert(u.id, 'GOOGLE', purchaseToken, p.id, status, expiry)
        if (body.acknowledgementState == 'ACKNOWLEDGEMENT_STATE_PENDING' && status == 'ACTIVE') {
            def ack = http.send(HttpRequest.newBuilder(URI.create("${base}/subscriptions/${enc(productId)}/tokens/${enc(purchaseToken)}:acknowledge"))
                .header('Authorization', "Bearer ${access}").header('Content-Type', 'application/json')
                .POST(HttpRequest.BodyPublishers.ofString('{}')).build(), HttpResponse.BodyHandlers.ofString())
            if (ack.statusCode() >= 300) log.warn('Play acknowledge failed: {} {}', ack.statusCode(), ack.body())
        }
        userService.view(recompute(u))
    }

    private String googleAccessToken() {
        def creds = new File(props.billing.google.serviceAccountJson).withInputStream { GoogleCredentials.fromStream(it) }
            .createScoped(['https://www.googleapis.com/auth/androidpublisher'])
        creds.refreshIfExpired()
        creds.accessToken.tokenValue
    }

    private static String enc(String s) { URLEncoder.encode(s, 'UTF-8') }

    // ---------------- shared ----------------
    private void upsert(Long userId, String provider, String externalId, String plan, String status, Instant end) {
        Subscription s = subs.findFirstByProviderAndExternalId(provider, externalId).orElse(null)
            ?: new Subscription(userId: userId, provider: provider, externalId: externalId)
        s.plan = plan
        s.status = status
        s.currentPeriodEnd = end
        s.updatedAt = Instant.now()
        subs.save(s)
    }

    /** premium_until = the latest end of any active subscription (Stripe, Google, dev or admin grant). */
    User recompute(User u) {
        Instant now = Instant.now()
        u.premiumUntil = subs.findByUserId(u.id)
            .findAll { it.status == 'ACTIVE' && it.currentPeriodEnd?.isAfter(now) }
            .collect { it.currentPeriodEnd }.max()
        users.save(u)
    }
}
