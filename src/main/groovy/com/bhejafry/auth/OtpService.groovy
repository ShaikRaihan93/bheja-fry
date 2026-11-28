package com.bhejafry.auth

import com.bhejafry.config.AppProperties
import com.bhejafry.domain.OtpCode
import com.bhejafry.domain.OtpCodeRepository
import com.bhejafry.web.ApiException
import org.springframework.http.HttpStatus
import org.springframework.security.crypto.password.PasswordEncoder
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

import java.security.SecureRandom
import java.time.Duration
import java.time.Instant

@Service
class OtpService {
    static final Duration TTL = Duration.ofMinutes(5)
    static final Duration RESEND_GAP = Duration.ofSeconds(30)
    static final int MAX_PER_HOUR = 5
    static final int MAX_ATTEMPTS = 5

    private final OtpCodeRepository repo
    private final SmsSender sms
    private final PasswordEncoder encoder
    private final AppProperties props
    private final SecureRandom random = new SecureRandom()

    OtpService(OtpCodeRepository repo, SmsSender sms, PasswordEncoder encoder, AppProperties props) {
        this.repo = repo; this.sms = sms; this.encoder = encoder; this.props = props
    }

    /** "98765 43210", "+91 98765-43210", "919876543210" → "+919876543210". Other countries need a leading +. */
    static String normalise(String raw) {
        String s = (raw ?: '').replaceAll(/[\s\-().]/, '')
        if (s ==~ /[6-9]\d{9}/) return '+91' + s
        if (s ==~ /91[6-9]\d{9}/) return '+' + s
        if (s ==~ /0[6-9]\d{9}/) return '+91' + s.substring(1)
        if (s ==~ /\+[1-9]\d{7,14}/) return s
        throw new ApiException(HttpStatus.BAD_REQUEST, 'PHONE_INVALID', 'Please enter a valid mobile number.')
    }

    @Transactional
    Map request(String rawPhone) {
        String phone = normalise(rawPhone)
        Instant now = Instant.now()
        OtpCode last = repo.findFirstByPhoneOrderByCreatedAtDesc(phone).orElse(null)
        if (last && last.createdAt.isAfter(now - RESEND_GAP)) {
            long wait = Duration.between(now, last.createdAt + RESEND_GAP).seconds + 1
            throw new OtpLimitException('OTP_TOO_SOON', "Please wait ${wait}s before asking for a new code.", wait)
        }
        if (repo.countByPhoneAndCreatedAtAfter(phone, now - Duration.ofHours(1)) >= MAX_PER_HOUR) {
            throw new OtpLimitException('OTP_LIMIT', 'Too many codes requested. Try again in an hour.', 3600)
        }
        String code = String.format('%06d', random.nextInt(1_000_000))
        repo.save(new OtpCode(phone: phone, codeHash: encoder.encode(code), expiresAt: now + TTL, createdAt: now))
        sms.sendOtp(phone, code)
        Map out = [phone: phone, expiresInSec: TTL.seconds, resendInSec: RESEND_GAP.seconds]
        if (props.auth.otp.devMode) out.devCode = code
        out
    }

    /**
     * Checks the latest code for the number. `consume` = false lets the caller keep the code valid
     * (used when a new account still needs a name).
     */
    @Transactional(noRollbackFor = ApiException)
    String check(String rawPhone, String code, boolean consume) {
        String phone = normalise(rawPhone)
        OtpCode otp = repo.findFirstByPhoneOrderByCreatedAtDesc(phone).orElse(null)
        if (otp == null || otp.used || otp.expiresAt.isBefore(Instant.now()) || otp.attempts >= MAX_ATTEMPTS) {
            throw new ApiException(HttpStatus.BAD_REQUEST, 'OTP_EXPIRED', 'This code has expired. Please request a new one.')
        }
        if (!(code ==~ /\d{6}/) || !encoder.matches(code, otp.codeHash)) {
            otp.attempts++
            repo.save(otp)
            int left = MAX_ATTEMPTS - otp.attempts
            if (left <= 0) throw new ApiException(HttpStatus.BAD_REQUEST, 'OTP_EXPIRED', 'Too many wrong tries. Please request a new code.')
            throw new OtpInvalidException(left)
        }
        if (consume) { otp.used = true; repo.save(otp) }
        phone
    }
}

class OtpLimitException extends ApiException {
    final long retryInSec
    OtpLimitException(String code, String msg, long retryInSec) { super(HttpStatus.TOO_MANY_REQUESTS, code, msg); this.retryInSec = retryInSec; details.retryInSec = retryInSec }
}

class OtpInvalidException extends ApiException {
    final int attemptsLeft
    OtpInvalidException(int left) { super(HttpStatus.BAD_REQUEST, 'OTP_INVALID', "That code isn't right. ${left} ${left == 1 ? 'try' : 'tries'} left."); this.attemptsLeft = left; details.attemptsLeft = left }
}
