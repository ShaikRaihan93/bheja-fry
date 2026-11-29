package com.bhejafry.config

import org.springframework.boot.context.properties.ConfigurationProperties

import java.time.ZoneId

@ConfigurationProperties(prefix = 'bhejafry')
class AppProperties {
    String zone = 'Asia/Kolkata'
    String baseUrl = 'http://localhost:8096'
    int freeGamesPerDay = 3
    Jwt jwt = new Jwt()
    Billing billing = new Billing()
    Auth auth = new Auth()
    Admin admin = new Admin()
    Monitoring monitoring = new Monitoring()

    static class Monitoring {
        /** Public Sentry DSN for the browser app; empty = no browser error tracking. */
        String webDsn = ''
        String environment = 'local'
    }

    static class Admin {
        /** Comma-separated emails that are always admins. */
        String emails = ''
        Set<String> emailSet() { emails ? emails.split(',')*.trim()*.toLowerCase().findAll().toSet() : [] as Set }
    }

    static class Auth {
        /** Comma-separated OAuth client ids accepted as the Google ID token audience; the first is the Web client id. */
        String googleClientIds = ''
        Otp otp = new Otp()

        List<String> googleClientIdList() { googleClientIds ? googleClientIds.split(',')*.trim().findAll() : [] }
    }

    static class Otp {
        /** true: no SMS is sent; the code is returned to the client and logged. Never in production. */
        boolean devMode = true
        String provider = 'twilio'
        String twilioAccountSid = ''
        String twilioAuthToken = ''
        String twilioFrom = ''
    }

    ZoneId zoneId() { ZoneId.of(zone) }

    static class Jwt {
        String secret = ''
        int ttlDays = 30
    }

    static class Billing {
        boolean devMode = false
        List<Plan> plans = []
        Stripe stripe = new Stripe()
        Google google = new Google()

        Plan plan(String id) { plans.find { it.id == id } }
        Plan planForGoogleProduct(String productId) { plans.find { it.googleProductId == productId } }
        Plan planForStripePrice(String priceId) { plans.find { it.stripePriceId && it.stripePriceId == priceId } }
    }

    static class Plan {
        String id
        String label
        String price
        String interval
        int days
        String googleProductId
        String stripePriceId
    }

    static class Stripe {
        String secretKey = ''
        String webhookSecret = ''
        boolean isEnabled() { secretKey && webhookSecret }
    }

    static class Google {
        String packageName = 'com.bhejafry.app'
        String serviceAccountJson = ''
        boolean isEnabled() { serviceAccountJson as boolean }
    }
}
