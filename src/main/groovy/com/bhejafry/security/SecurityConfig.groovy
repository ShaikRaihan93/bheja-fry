package com.bhejafry.security

import org.springframework.boot.web.servlet.FilterRegistrationBean
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.http.HttpMethod
import org.springframework.security.config.annotation.web.builders.HttpSecurity
import org.springframework.security.config.http.SessionCreationPolicy
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder
import org.springframework.security.crypto.password.PasswordEncoder
import org.springframework.security.web.SecurityFilterChain
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter

@Configuration
class SecurityConfig {

    @Bean
    PasswordEncoder passwordEncoder() { new BCryptPasswordEncoder() }

    /** The JWT filter runs inside the security chain only; stop Boot from also registering it as a plain servlet filter. */
    @Bean
    FilterRegistrationBean<JwtAuthFilter> jwtFilterRegistration(JwtAuthFilter filter) {
        def reg = new FilterRegistrationBean<JwtAuthFilter>(filter)
        reg.enabled = false
        reg
    }

    @Bean
    SecurityFilterChain filterChain(HttpSecurity http, JwtAuthFilter jwtFilter) {
        http
            .csrf { it.disable() }                       // stateless bearer tokens, no cookies
            .sessionManagement { it.sessionCreationPolicy(SessionCreationPolicy.STATELESS) }
            .httpBasic { it.disable() }
            .formLogin { it.disable() }
            .headers { h ->
                h.frameOptions { it.sameOrigin() }
                h.contentSecurityPolicy { it.policyDirectives(
                    "default-src 'self'; script-src 'self' https://accounts.google.com/gsi/client https://browser.sentry-cdn.com; " +
                    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com/gsi/style; " +
                    "font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https://*.googleusercontent.com; media-src 'self' data: blob:; " +
                    "frame-src https://accounts.google.com/gsi/; connect-src 'self' https://accounts.google.com/gsi/ https://*.ingest.sentry.io https://*.ingest.us.sentry.io https://*.ingest.de.sentry.io; " +
                    "frame-ancestors 'self'; form-action 'self' https://checkout.stripe.com") }
            }
            .authorizeHttpRequests { a ->
                a.requestMatchers(HttpMethod.POST, '/api/auth/register', '/api/auth/login', '/api/auth/google',
                                  '/api/auth/otp/request', '/api/auth/otp/verify').permitAll()
                 .requestMatchers(HttpMethod.GET, '/api/auth/config').permitAll()
                 .requestMatchers(HttpMethod.GET, '/api/billing/config').permitAll()
                 .requestMatchers(HttpMethod.POST, '/api/billing/stripe/webhook').permitAll()
                 .requestMatchers('/actuator/health').permitAll()
                 .requestMatchers('/api/**').authenticated()
                 .anyRequest().permitAll()                // static web app + game pages
            }
            .exceptionHandling { e ->
                e.authenticationEntryPoint { req, res, ex ->
                    res.status = 401
                    res.contentType = 'application/json'
                    res.writer.write('{"error":"UNAUTHORIZED","message":"Please log in again."}')
                }
            }
            .addFilterBefore(jwtFilter, UsernamePasswordAuthenticationFilter)
        http.build()
    }
}
