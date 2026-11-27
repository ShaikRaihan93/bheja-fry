package com.bhejafry.security

import com.bhejafry.web.ApiException
import org.springframework.security.core.context.SecurityContextHolder

final class CurrentUser {
    private CurrentUser() {}

    static Long id() {
        def p = SecurityContextHolder.context.authentication?.principal
        if (p instanceof Long) return p as Long
        throw ApiException.unauthorized('Please log in again.')
    }
}
