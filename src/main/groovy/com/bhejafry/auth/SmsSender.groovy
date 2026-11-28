package com.bhejafry.auth

import com.bhejafry.config.AppProperties
import com.bhejafry.web.ApiException
import groovy.util.logging.Slf4j
import org.springframework.http.HttpStatus
import org.springframework.stereotype.Component

import java.net.http.HttpClient
import java.net.http.HttpRequest
import java.net.http.HttpResponse
import java.nio.charset.StandardCharsets
import java.time.Duration

/** Sends the OTP text. In dev mode nothing is sent; the code is only logged (and returned to the client by OtpService). */
@Slf4j
@Component
class SmsSender {
    private final AppProperties props
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build()

    SmsSender(AppProperties props) { this.props = props }

    void sendOtp(String phone, String code) {
        def otp = props.auth.otp
        String text = "${code} is your Bheja Fry code. It expires in 5 minutes. Don't share it with anyone."
        if (otp.devMode) {
            log.info('[OTP dev mode] code for {}: {}', mask(phone), code)
            return
        }
        if (otp.provider == 'twilio') { twilio(phone, text); return }
        throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, 'SMS_DISABLED', 'SMS sign-in is not set up yet.')
    }

    private void twilio(String phone, String text) {
        def o = props.auth.otp
        if (!o.twilioAccountSid || !o.twilioAuthToken || !o.twilioFrom) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, 'SMS_DISABLED', 'SMS sign-in is not set up yet.')
        }
        String form = ['To': phone, 'From': o.twilioFrom, 'Body': text]
            .collect { k, v -> URLEncoder.encode(k, 'UTF-8') + '=' + URLEncoder.encode(v, 'UTF-8') }.join('&')
        String auth = Base64.encoder.encodeToString("${o.twilioAccountSid}:${o.twilioAuthToken}".getBytes(StandardCharsets.UTF_8))
        def res = http.send(HttpRequest.newBuilder(URI.create("https://api.twilio.com/2010-04-01/Accounts/${o.twilioAccountSid}/Messages.json"))
            .header('Authorization', "Basic ${auth}").header('Content-Type', 'application/x-www-form-urlencoded')
            .timeout(Duration.ofSeconds(15)).POST(HttpRequest.BodyPublishers.ofString(form)).build(), HttpResponse.BodyHandlers.ofString())
        if (res.statusCode() >= 300) {
            log.warn('Twilio send failed: {} {}', res.statusCode(), res.body())
            throw new ApiException(HttpStatus.BAD_GATEWAY, 'SMS_FAILED', "We couldn't send the code. Please try again.")
        }
    }

    static String mask(String phone) { phone && phone.length() > 4 ? '*' * (phone.length() - 4) + phone[-4..-1] : '****' }
}
