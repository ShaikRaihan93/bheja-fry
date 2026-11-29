package com.bhejafry.app.data

import android.util.Log
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock

/**
 * Pushes the outbox / journal outbox, then refreshes every cache from the server (docs/OFFLINE.md).
 * Triggered on app start, resume, after each finished game and when connectivity returns. One sync at a time.
 */
class SyncManager(
    private val repo: Repository,
    private val cache: CacheStore,
    private val session: Session,
    private val scope: CoroutineScope,
) {
    private val mutex = Mutex()
    private val _syncing = MutableStateFlow(false)
    val syncing: StateFlow<Boolean> = _syncing.asStateFlow()
    private val _lastError = MutableStateFlow<String?>(null)
    val lastError: StateFlow<String?> = _lastError.asStateFlow()

    fun requestSync() { scope.launch { sync() } }

    /** Returns true when push + refresh completed. If a sync is already running, waits for it instead. */
    suspend fun sync(): Boolean {
        if (session.token.isNullOrBlank()) return false
        if (mutex.isLocked) { mutex.withLock { }; return _lastError.value == null }
        return mutex.withLock {
            _syncing.value = true
            try {
                val ok = pushPlays() && pushJournal() && refreshAll()
                if (ok) { _lastError.value = null; cache.update { it.copy(lastSyncAt = System.currentTimeMillis()) } }
                ok
            } finally {
                _syncing.value = false
            }
        }
    }

    private fun fail(e: Throwable?): Boolean {
        _lastError.value = e?.message ?: "Sync failed"
        Log.i(TAG, "sync stopped: ${e?.message}")
        return false
    }

    private suspend fun pushPlays(): Boolean {
        while (true) {
            val batch = cache.data.outbox.take(200)
            if (batch.isEmpty()) return true
            val res = repo.syncPlays(batch)
            val body = res.getOrElse { return fail(it) }
            val byId = body.results.associateBy { it.id }
            val rejected = batch.count { byId[it.id]?.status == "REJECTED" }
            val handled = batch.filter { byId[it.id]?.status in setOf("APPLIED", "DUPLICATE", "REJECTED") }.map { it.id }.toSet()
            cache.update { d ->
                d.copy(
                    outbox = d.outbox.filterNot { it.id in handled },
                    syncNotice = if (rejected > 0) "$rejected offline ${if (rejected == 1) "play" else "plays"} couldn't be counted (too old or not unlocked that day)." else d.syncNotice,
                )
            }
            if (handled.isEmpty()) return fail(IllegalStateException("Server didn't confirm any plays"))
        }
    }

    private suspend fun pushJournal(): Boolean {
        for (q in cache.data.journalOutbox) {
            val res = repo.journalAdd(q)
            val err = res.exceptionOrNull() as? ApiException
            when {
                res.isSuccess -> cache.update { d -> d.copy(journalOutbox = d.journalOutbox.filterNot { it.clientId == q.clientId }) }
                err != null && err.status in 400..499 && err.status != 401 -> {
                    // The server will never accept this entry (bad data); drop it rather than retry forever.
                    cache.update { d -> d.copy(journalOutbox = d.journalOutbox.filterNot { it.clientId == q.clientId }) }
                }
                else -> return fail(err)
            }
        }
        return true
    }

    private suspend fun refreshAll(): Boolean = coroutineScope {
        val me = repo.refreshMe()
        if (me.isFailure) return@coroutineScope fail(me.exceptionOrNull())
        val kinds = (JOURNAL_KINDS + cache.data.journal.keys).distinct()
        val results = listOf(
            async { repo.games() },
            async { repo.daily() },
            async { repo.upcoming(7) },
            async { repo.stats() },
            async { repo.review() },
        ) + kinds.map { k -> async { repo.journalList(k) } }
        val all = results.awaitAll()
        val firstErr = all.firstOrNull { it.isFailure }?.exceptionOrNull()
        if (firstErr != null) fail(firstErr) else true
    }

    private companion object {
        const val TAG = "BhejaSync"
        /** Mind Kitchen tools that keep a journal (the KIND constants in static/games). */
        val JOURNAL_KINDS = listOf("thought-record", "grounding-54321", "focus-sprint")
    }
}
