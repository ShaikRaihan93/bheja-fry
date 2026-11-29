package com.bhejafry.app.data

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject

@Serializable
data class JournalItem(
    val id: String,
    val kind: String,
    val data: JsonElement = JsonObject(emptyMap()),
    val createdAt: String = "",
)

/** A finished play waiting for POST /api/sync/plays (field names = the sync contract). */
@Serializable
data class OutboxPlay(
    val id: String,
    val gameId: String,
    val level: Int,
    val seed: Long,
    val score: Int,
    val accuracy: Double,
    val durationMs: Long,
    val finishedAt: String,
    val stats: JsonElement = JsonObject(emptyMap()),
)

@Serializable
data class QueuedJournal(val clientId: String, val kind: String, val data: JsonElement, val createdAt: String)

@Serializable
data class UpcomingDay(val date: String, val gameIds: List<String> = emptyList())

@Serializable
data class SyncPlaysRequest(val plays: List<OutboxPlay>)

@Serializable
data class SyncResult(val id: String, val status: String = "", val reason: String? = null)

@Serializable
data class SyncPlaysResponse(val results: List<SyncResult> = emptyList())

@Serializable
data class JournalAddRequest(val kind: String, val data: JsonElement, val clientId: String)

/** Everything the app needs to run offline. Persisted as one JSON file. */
@Serializable
data class CacheData(
    val userId: String? = null,
    val user: User? = null,
    val games: List<Game> = emptyList(),
    /** date -> today's 3 pick ids (today + next 6 days). */
    val picks: Map<String, List<String>> = emptyMap(),
    /** date -> game ids played that day (server playedToday + local plays). */
    val playedByDate: Map<String, List<String>> = emptyMap(),
    val stats: Stats? = null,
    val statsUpdatedAt: Long = 0,
    val lastSyncAt: Long = 0,
    val billingConfig: BillingConfig? = null,
    /** kind -> entries, newest first (server entries + queued local ones). */
    val journal: Map<String, List<JournalItem>> = emptyMap(),
    val outbox: List<OutboxPlay> = emptyList(),
    val journalOutbox: List<QueuedJournal> = emptyList(),
    /** English game id -> review keys due today (spaced repetition), from GET /api/review. */
    val review: Map<String, List<String>> = emptyMap(),
    /** Shown once on Home after the server rejected offline plays. */
    val syncNotice: String? = null,
)
