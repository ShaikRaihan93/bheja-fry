package com.bhejafry.auth

import com.bhejafry.config.AppProperties
import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken
import com.google.api.client.googleapis.auth.oauth2.GoogleIdTokenVerifier
import com.google.api.client.http.javanet.NetHttpTransport
import com.google.api.client.json.gson.GsonFactory
import groovy.transform.Immutable
import groovy.util.logging.Slf4j
import org.springframework.stereotype.Component

/** What we keep from a verified Google ID token. */
@Immutable
class GoogleIdentity {
    String sub
    String email
    boolean emailVerified
    String name
}

/**
 * Verifies Google ID tokens: signature (Google's rotating public keys, cached), issuer, audience
 * (our client ids) and expiry. Returns null when the token isn't valid.
 */
@Slf4j
@Component
class GoogleTokenVerifier {
    private final AppProperties props
    private volatile GoogleIdTokenVerifier verifier

    GoogleTokenVerifier(AppProperties props) { this.props = props }

    boolean isEnabled() { !props.auth.googleClientIdList().isEmpty() }

    GoogleIdentity verify(String idToken) {
        try {
            GoogleIdToken token = delegate().verify(idToken)
            if (token == null) {
                // explain which check failed (no secrets: just issuer, audience, timing)
                def parsed = GoogleIdToken.parse(GsonFactory.getDefaultInstance(), idToken)
                GoogleIdToken.Payload p = parsed.getPayload()
                log.info('Google token failed verification: iss={} aud={} expected={} exp={} now={} signatureOk={}',
                    p.getIssuer(), p.getAudience(), props.auth.googleClientIdList(), p.getExpirationTimeSeconds(), (long) (System.currentTimeMillis() / 1000),
                    delegate().verifySignature(parsed))
                return null
            }
            // Payload is a Map (GenericJson): Groovy's `p.subject` would read a "subject" key, so call the getters explicitly
            fromPayload(token.getPayload())
        } catch (Exception e) {
            log.warn('Google token rejected: {}', e.toString(), e)
            null
        }
    }

    static GoogleIdentity fromPayload(GoogleIdToken.Payload p) {
        new GoogleIdentity(sub: p.getSubject(), email: p.getEmail(), emailVerified: Boolean.TRUE == p.getEmailVerified(),
            name: (p.get('name') ?: p.get('given_name') ?: '') as String)
    }

    private GoogleIdTokenVerifier delegate() {
        if (verifier == null) {
            synchronized (this) {
                if (verifier == null) {
                    verifier = new GoogleIdTokenVerifier.Builder(new NetHttpTransport(), GsonFactory.getDefaultInstance())
                        .setAudience(props.auth.googleClientIdList())
                        .setIssuers(['accounts.google.com', 'https://accounts.google.com'])
                        .build()
                }
            }
        }
        verifier
    }
}
