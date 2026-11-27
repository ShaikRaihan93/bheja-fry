package com.bhejafry.app.data

import java.time.Instant
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.OffsetDateTime
import java.time.ZoneId

object Dates {
    private val SERVER_ZONE: ZoneId = ZoneId.of("Asia/Kolkata")

    /** "Today" = the device's local date (users are in India; the server uses Asia/Kolkata). */
    fun today(): String = LocalDate.now().toString()

    fun daysAgo(n: Long): String = LocalDate.now().minusDays(n).toString()

    fun nowIso(): String = Instant.now().toString()

    /** Parses the server's ISO-8601 timestamps (with or without offset). Null if unparseable. */
    fun parseInstant(s: String?): Instant? {
        if (s.isNullOrBlank()) return null
        return runCatching { Instant.parse(s) }.getOrNull()
            ?: runCatching { OffsetDateTime.parse(s).toInstant() }.getOrNull()
            ?: runCatching { LocalDateTime.parse(s).atZone(SERVER_ZONE).toInstant() }.getOrNull()
            ?: runCatching { LocalDate.parse(s.take(10)).plusDays(1).atStartOfDay(SERVER_ZONE).toInstant() }.getOrNull()
    }
}
