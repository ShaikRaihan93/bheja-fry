package com.bhejafry.security

import com.bhejafry.config.AppProperties
import com.bhejafry.domain.User
import groovy.util.logging.Slf4j
import io.jsonwebtoken.JwtException
import io.jsonwebtoken.Jwts
import io.jsonwebtoken.security.Keys
import org.springframework.stereotype.Service

import javax.crypto.SecretKey
import java.nio.charset.StandardCharsets
import java.security.SecureRandom
import java.time.Duration
import java.time.Instant

@Slf4j
@Service
class JwtService {
    private final SecretKey key
    private final Duration ttl

    JwtService(AppProperties props) {
        String secret = props.jwt.secret
        if (!secret) {
            log.warn('JWT_SECRET is not set: using a random secret, so tokens stop working after a restart.')
            byte[] random = new byte[48]
            new SecureRandom().nextBytes(random)
            key = Keys.hmacShaKeyFor(random)
        } else {
            if (secret.length() < 32) throw new IllegalStateException('JWT_SECRET must be at least 32 characters')
            key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8))
        }
        ttl = Duration.ofDays(props.jwt.ttlDays)
    }

    String issue(User user) {
        Instant now = Instant.now()
        Jwts.builder()
            .subject(user.id.toString())
            .issuedAt(Date.from(now))
            .expiration(Date.from(now + ttl))
            .signWith(key)
            .compact()
    }

    /** @return the user id, or null when the token is invalid or expired */
    Long verify(String token) {
        try {
            // getSubject() explicitly: Claims is a Map, so Groovy's `.subject` would look up a "subject" key instead
            Long.valueOf(Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload().getSubject())
        } catch (JwtException | IllegalArgumentException ignored) {
            null
        }
    }
}
