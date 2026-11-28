package com.bhejafry

import com.bhejafry.auth.GoogleIdentity
import com.bhejafry.auth.GoogleTokenVerifier
import com.fasterxml.jackson.databind.ObjectMapper
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.boot.test.mock.mockito.MockBean
import org.springframework.http.MediaType
import org.springframework.test.context.ActiveProfiles
import org.springframework.test.web.servlet.MockMvc

import static org.mockito.ArgumentMatchers.anyString
import static org.mockito.Mockito.when
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status

@SpringBootTest(properties = ['bhejafry.auth.google-client-ids=test-web-client.apps.googleusercontent.com'])
@AutoConfigureMockMvc
@ActiveProfiles('test')
class SsoFlowTest {
    @Autowired MockMvc mvc
    @Autowired ObjectMapper json
    @MockBean GoogleTokenVerifier google

    private Map send(String path, Map body, int expect = 200, String token = null) {
        def req = request(org.springframework.http.HttpMethod.POST, path).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body))
        if (token) req.header('Authorization', "Bearer $token")
        json.readValue(mvc.perform(req).andExpect(status().is(expect)).andReturn().response.contentAsString, Map)
    }

    @Test
    void 'google sign-in creates an account, then logs in, and links to an existing email account'() {
        when(google.isEnabled()).thenReturn(true)
        when(google.verify('tok-new')).thenReturn(new GoogleIdentity(sub: 'g-1', email: 'Asha@Gmail.com', emailVerified: true, name: 'Asha G'))
        Map first = send('/api/auth/google', [idToken: 'tok-new'])
        assert first.created && first.token && first.user.email == 'asha@gmail.com' && first.user.authMethods == ['google'] && first.user.name == 'Asha G'
        Map again = send('/api/auth/google', [idToken: 'tok-new'])
        assert !again.created && again.user.id == first.user.id

        // existing password account with the same email gets Google linked
        send('/api/auth/register', [name: 'Ravi', email: 'ravi@test.dev', password: 'password123'])
        when(google.verify('tok-ravi')).thenReturn(new GoogleIdentity(sub: 'g-2', email: 'ravi@test.dev', emailVerified: true, name: 'Ravi K'))
        Map linked = send('/api/auth/google', [idToken: 'tok-ravi'])
        assert !linked.created && linked.user.name == 'Ravi' && linked.user.authMethods == ['password', 'google']

        // Google-only accounts can't be logged into with a password
        send('/api/auth/login', [email: 'asha@gmail.com', password: 'anything123'], 401)
    }

    @Test
    void 'google sign-in rejects bad and unverified tokens'() {
        when(google.isEnabled()).thenReturn(true)
        when(google.verify(anyString())).thenReturn(null)
        assert send('/api/auth/google', [idToken: 'garbage'], 401).error == 'GOOGLE_INVALID'
        when(google.verify('unverified')).thenReturn(new GoogleIdentity(sub: 'g-3', email: 'x@y.z', emailVerified: false, name: 'X'))
        assert send('/api/auth/google', [idToken: 'unverified'], 401).error == 'GOOGLE_INVALID'
        send('/api/auth/google', [:], 400)
    }

    @Test
    void 'phone OTP: new number asks for a name without burning the code, then signs in'() {
        Map r = send('/api/auth/otp/request', [phone: '98765 43210'])
        assert r.phone == '+919876543210' && r.devCode ==~ /\d{6}/
        assert send('/api/auth/otp/request', [phone: '9876543210'], 429).error == 'OTP_TOO_SOON'

        String wrong = r.devCode == '000000' ? '111111' : '000000'
        Map bad = send('/api/auth/otp/verify', [phone: '9876543210', code: wrong], 400)
        assert bad.error == 'OTP_INVALID' && bad.attemptsLeft == 4

        assert send('/api/auth/otp/verify', [phone: '9876543210', code: r.devCode], 400).error == 'NAME_REQUIRED'
        Map ok = send('/api/auth/otp/verify', [phone: '+919876543210', code: r.devCode, name: 'Noor'])
        assert ok.created && ok.user.phone == '+919876543210' && ok.user.email == null && ok.user.authMethods == ['phone']
        assert send('/api/auth/otp/verify', [phone: '9876543210', code: r.devCode, name: 'Noor'], 400).error == 'OTP_EXPIRED'

        // rename
        Map renamed = json.readValue(mvc.perform(patch('/api/me').contentType(MediaType.APPLICATION_JSON)
            .header('Authorization', "Bearer ${ok.token}").content('{"name":"Noor Ayesha"}')).andExpect(status().isOk()).andReturn().response.contentAsString, Map)
        assert renamed.name == 'Noor Ayesha'
    }

    @Test
    void 'phone OTP: invalid numbers and too many wrong tries'() {
        assert send('/api/auth/otp/request', [phone: '12345'], 400).error == 'PHONE_INVALID'
        Map r = send('/api/auth/otp/request', [phone: '9123456780'])
        String wrong = r.devCode == '000000' ? '111111' : '000000'
        4.times { send('/api/auth/otp/verify', [phone: '9123456780', code: wrong], 400) }
        assert send('/api/auth/otp/verify', [phone: '9123456780', code: wrong], 400).error == 'OTP_EXPIRED'
        assert send('/api/auth/otp/verify', [phone: '9123456780', code: r.devCode, name: 'X'], 400).error == 'OTP_EXPIRED'
    }

    @Test
    void 'auth config is public'() {
        Map c = json.readValue(mvc.perform(get('/api/auth/config')).andExpect(status().isOk()).andReturn().response.contentAsString, Map)
        assert c.googleClientId == 'test-web-client.apps.googleusercontent.com' && c.phoneOtp && c.otpDevMode
    }
}
