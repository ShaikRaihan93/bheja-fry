package com.bhejafry.security

import org.springframework.jdbc.core.JdbcTemplate
import org.springframework.stereotype.Component

import java.util.concurrent.ConcurrentHashMap

/**
 * In-memory set of disabled user ids, so the JWT filter can reject them without a DB hit per request.
 * Loaded lazily from the DB and kept current by AdminService (single app instance).
 */
@Component
class DisabledUsers {
    private final JdbcTemplate jdbc
    private final Set<Long> ids = ConcurrentHashMap.newKeySet()
    private volatile boolean loaded = false

    DisabledUsers(JdbcTemplate jdbc) { this.jdbc = jdbc }

    boolean contains(Long id) {
        if (!loaded) reload()
        id in ids
    }

    synchronized void reload() {
        ids.clear()
        ids.addAll(jdbc.queryForList('SELECT id FROM users WHERE disabled = TRUE', Long))
        loaded = true
    }

    void set(Long id, boolean disabled) {
        if (!loaded) reload()
        disabled ? ids.add(id) : ids.remove(id)
    }
}
