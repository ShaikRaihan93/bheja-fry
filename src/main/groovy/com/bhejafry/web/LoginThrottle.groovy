package com.bhejafry.web

import org.springframework.http.HttpStatus
import org.springframework.stereotype.Component

import java.util.concurrent.ConcurrentHashMap

/** Slows down password guessing: 8 failed logins per email lock it for 15 minutes (in memory, per instance). */
@Component
class LoginThrottle {
    static final int MAX_FAILURES = 8
    static final long LOCK_MS = 15 * 60 * 1000L

    private final Map<String, long[]> failures = new ConcurrentHashMap<>()   // email -> [count, firstFailureAt]

    void check(String email) {
        long[] f = failures[key(email)]
        if (f && f[0] >= MAX_FAILURES) {
            if (System.currentTimeMillis() - f[1] < LOCK_MS) {
                throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, 'TOO_MANY_ATTEMPTS', 'Too many attempts. Try again in 15 minutes.')
            }
            failures.remove(key(email))
        }
    }

    void failure(String email) {
        failures.compute(key(email)) { k, v -> v ? [v[0] + 1, v[1]] as long[] : [1L, System.currentTimeMillis()] as long[] }
    }

    void success(String email) { failures.remove(key(email)) }

    private static String key(String email) { email?.trim()?.toLowerCase() ?: '' }
}
