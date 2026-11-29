package com.bhejafry.app.data

import android.content.Context
import android.util.Log
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.io.File

/**
 * Local cache for offline play: one JSON file in app-private storage, mirrored in a StateFlow
 * so screens re-render whenever it changes. Writes are synchronous (the JS bridge is synchronous).
 */
class CacheStore(context: Context, private val json: Json) {
    private val file = File(context.filesDir, "bf_cache.json")
    private val lock = Any()
    private val _state = MutableStateFlow(read())
    val state: StateFlow<CacheData> = _state.asStateFlow()
    val data: CacheData get() = _state.value

    private fun read(): CacheData = try {
        if (file.exists()) json.decodeFromString(CacheData.serializer(), file.readText()) else CacheData()
    } catch (e: Exception) {
        Log.w(TAG, "Cache unreadable, starting fresh", e)
        CacheData()
    }

    fun update(block: (CacheData) -> CacheData): CacheData = synchronized(lock) {
        val next = block(_state.value)
        if (next != _state.value) {
            _state.value = next
            try {
                val tmp = File(file.parentFile, file.name + ".tmp")
                tmp.writeText(json.encodeToString(next))
                if (!tmp.renameTo(file)) { file.delete(); tmp.renameTo(file) }
            } catch (e: Exception) {
                Log.e(TAG, "Cache write failed", e)
            }
        }
        next
    }

    // ---- account lifecycle ----

    /** New sign-in: keep the cache (incl. unsynced outbox) only if it belongs to the same user. */
    fun prepareForUser(userId: String) = update { if (it.userId == userId) it else CacheData(userId = userId) }

    /** Log out: drop personal data, but keep unsynced plays/journal so they sync when the same user returns. */
    fun clearOnLogout() = update { CacheData(userId = it.userId, outbox = it.outbox, journalOutbox = it.journalOutbox) }

    // ---- server responses ----

    fun setUser(user: User) = update {
        it.copy(user = user, userId = user.id.ifBlank { it.userId ?: "" }.ifBlank { null })
    }

    fun applyGames(server: List<Game>) = update { d ->
        val pending = d.outbox.map { it.gameId }.toSet()
        val merged = server.map { g ->
            val local = d.games.firstOrNull { it.id == g.id }
            // Unsynced local plays: keep local progress until the server has seen them.
            if (local != null && g.id in pending) g.copy(level = local.level, best = maxNullable(local.best, g.best)) else g
        }
        val today = Dates.today()
        val serverPlayed = server.filter { it.playedToday }.map { it.id }
        d.copy(games = merged, playedByDate = d.playedByDate.addAll(today, serverPlayed)).pruned()
    }

    fun applyDaily(daily: Daily) = update { d ->
        if (daily.date.isBlank()) return@update d
        d.copy(
            picks = d.picks + (daily.date to daily.games.map { it.id }),
            playedByDate = d.playedByDate.addAll(daily.date, daily.games.filter { it.playedToday }.map { it.id }),
            user = d.user?.copy(streak = daily.streak),
        ).pruned()
    }

    fun applyUpcoming(days: List<UpcomingDay>) = update { d ->
        d.copy(picks = d.picks + days.filter { it.date.isNotBlank() }.associate { it.date to it.gameIds }).pruned()
    }

    fun applyStats(stats: Stats) = update { it.copy(stats = stats, statsUpdatedAt = System.currentTimeMillis()) }

    fun applyReview(r: ReviewOverview) = update { d ->
        // keys answered in plays that haven't synced yet stay out, so they aren't asked twice
        val answered = d.outbox.flatMap { reviewKeys(it) }.toSet()
        d.copy(review = r.games.mapValues { (g, v) -> v.due.filterNot { "$g|$it" in answered } })
    }

    fun applyBillingConfig(cfg: BillingConfig) = update { it.copy(billingConfig = cfg) }

    fun applyJournal(kind: String, server: List<JournalItem>) = update { d ->
        val queued = d.journalOutbox.filter { it.kind == kind }.map { JournalItem(it.clientId, it.kind, it.data, it.createdAt) }
        val list = (queued + server).sortedByDescending { Dates.parseInstant(it.createdAt)?.toEpochMilli() ?: 0L }
        d.copy(journal = d.journal + (kind to list))
    }

    private fun CacheData.pruned(): CacheData {
        val cutoff = Dates.daysAgo(15)
        return copy(
            picks = picks.filterKeys { it >= cutoff },
            playedByDate = playedByDate.filterKeys { it >= cutoff },
        )
    }

    private companion object { const val TAG = "BhejaCache" }
}

internal fun Map<String, List<String>>.addAll(date: String, ids: List<String>): Map<String, List<String>> {
    if (ids.isEmpty()) return this
    return this + (date to (this[date].orEmpty() + ids).distinct())
}

internal fun maxNullable(a: Int?, b: Int?): Int? = when {
    a == null -> b
    b == null -> a
    else -> maxOf(a, b)
}

/** "gameId|key" for every review item recorded in a queued play's stats.review. */
internal fun reviewKeys(p: OutboxPlay): List<String> {
    val list = (p.stats as? kotlinx.serialization.json.JsonObject)?.get("review") as? kotlinx.serialization.json.JsonArray ?: return emptyList()
    return list.mapNotNull { e ->
        val k = ((e as? kotlinx.serialization.json.JsonObject)?.get("k") as? kotlinx.serialization.json.JsonPrimitive)?.takeIf { it.isString }?.content
        k?.let { "${p.gameId}|$it" }
    }
}
