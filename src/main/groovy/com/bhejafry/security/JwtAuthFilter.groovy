package com.bhejafry.security

import jakarta.servlet.FilterChain
import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.core.context.SecurityContextHolder
import org.springframework.stereotype.Component
import org.springframework.web.filter.OncePerRequestFilter

@Component
class JwtAuthFilter extends OncePerRequestFilter {
    private final JwtService jwt
    private final ActivityTracker activity

    JwtAuthFilter(JwtService jwt, ActivityTracker activity) { this.jwt = jwt; this.activity = activity }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain) {
        String header = req.getHeader('Authorization')
        if (header?.startsWith('Bearer ')) {
            Long userId = jwt.verify(header.substring(7).trim())
            if (userId != null) {
                def auth = new UsernamePasswordAuthenticationToken(userId, null, [new SimpleGrantedAuthority('ROLE_USER')])
                SecurityContextHolder.context.authentication = auth
                activity.seen(userId)
            }
        }
        chain.doFilter(req, res)
    }
}
