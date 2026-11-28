package com.bhejafry.auth

import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken
import com.google.api.client.json.gson.GsonFactory
import org.junit.jupiter.api.Test

class GoogleTokenVerifierTest {
    @Test
    void 'maps a real Google payload (JSON keys sub, email_verified) to an identity'() {
        // parse the way the library does, from JSON with Google's real key names
        def p = GsonFactory.getDefaultInstance().fromString(
            '{"iss":"https://accounts.google.com","sub":"1127","email":"asha@gmail.com","email_verified":true,"name":"Asha R"}',
            GoogleIdToken.Payload)
        GoogleIdentity g = GoogleTokenVerifier.fromPayload(p)
        assert g.sub == '1127'
        assert g.email == 'asha@gmail.com'
        assert g.emailVerified
        assert g.name == 'Asha R'
    }

    @Test
    void 'unverified email stays unverified'() {
        def p = GsonFactory.getDefaultInstance().fromString('{"sub":"1","email":"x@y.z","email_verified":false,"given_name":"X"}', GoogleIdToken.Payload)
        GoogleIdentity g = GoogleTokenVerifier.fromPayload(p)
        assert !g.emailVerified && g.name == 'X'
    }
}
