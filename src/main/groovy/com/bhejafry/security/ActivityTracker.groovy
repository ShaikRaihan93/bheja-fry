package com.bhejafry.security

import org.springframework.jdbc.core.JdbcTemplate
import org.springframework.stereotype.Component

import java.sql.Timestamp
import java.time.Instant
import java.util.concurrent.ConcurrentHashMap

/** Stamps users.last_seen_at on authenticated requests, at most once per 5 minutes per user (cheap). */
@Component
class ActivityTracker {
    static final long EVERY_MS = 5 * 60 * 1000L
    private final JdbcTemplate jdbc
    private final Map<Long, Long> lastWrite = new ConcurrentHashMap<>()

    ActivityTracker(JdbcTemplate jdbc) { this.jdbc = jdbc }

    void seen(Long userId) {
        long now = System.currentTimeMillis()
        Long prev = lastWrite[userId]
        if (prev != null && now - prev < EVERY_MS) return
        lastWrite[userId] = now
        try {
            jdbc.update('UPDATE users SET last_seen_at = ? WHERE id = ?', Timestamp.from(Instant.ofEpochMilli(now)), userId)
        } catch (Exception ignored) {
            // activity tracking must never break a request
        }
    }
}
