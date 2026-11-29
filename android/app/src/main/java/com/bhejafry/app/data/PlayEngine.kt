package com.bhejafry.app.data

import java.time.Instant
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import kotlin.math.roundToInt
import kotlin.random.Random
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.longOrNull
import kotlinx.serialization.json.put

/** Unlock rule and derived views, identical online and offline (docs/OFFLINE.md). */
object OfflineRules {
    fun isPremiumActive(user: User?, now: Instant = Instant.now()): Boolean {
        if (user?.premium != true) return false
        val until = Dates.parseInstant(user.premiumUntil) ?: return user.premiumUntil == null  // no end date = active
        return until.isAfter(now)
    }

    fun isUnlocked(game: Game, d: CacheData, today: String = Dates.today()): Boolean =
        game.category == "MIND" || game.category == "MOVE" || isPremiumActive(d.user) || game.id in d.picks[today].orEmpty()

    /** Catalogue with lock / today / played state computed locally for "today". */
    fun gamesView(d: CacheData, today: String = Dates.today()): List<Game> {
        val picks = d.picks[today].orEmpty()
        val played = d.playedByDate[today].orEmpty().toSet()
        return d.games.map { g ->
            g.copy(unlocked = isUnlocked(g, d, today), todayPick = g.id in picks, playedToday = g.id in played)
        }
    }

    /** Today's thali from the cached picks; null when today's picks are unknown (offline > 7 days). */
    fun dailyView(d: CacheData, today: String = Dates.today()): Daily? {
        val ids = d.picks[today] ?: return null
        val played = d.playedByDate[today].orEmpty().toSet()
        val byId = d.games.associateBy { it.id }
        val games = ids.mapNotNull { id -> byId[id]?.copy(unlocked = true, todayPick = true, playedToday = id in played) }
        return Daily(date = today, games = games, done = ids.count { it in played }, total = ids.size, streak = d.user?.streak ?: 0)
    }

    fun levelAfter(level: Int, accuracy: Double): Int = when {
        accuracy >= 0.85 -> (level + 1).coerceAtMost(10)
        accuracy < 0.6 -> (level - 1).coerceAtLeast(1)
        else -> level
    }
}

/**
 * Synchronous play engine behind the BhejaAndroid JS bridge. Answers from the local cache,
 * records finished plays / journal entries in the outbox, and asks for a sync afterwards.
 */
class PlayEngine(
    private val cache: CacheStore,
    private val json: Json,
    private val isOnline: () -> Boolean,
    private val onRecorded: () -> Unit,
    /** Server calls for the daily puzzle (online only); the bridge runs on a WebView background thread, so blocking is fine. */
    private val repo: Repository? = null,
) {
    private data class LocalSession(val gameId: String, val level: Int, val seed: Long)

    private val sessions = ConcurrentHashMap<String, LocalSession>()

    fun startGame(gameId: String): String {
        val d = cache.data
        val today = Dates.today()
        val game = d.games.firstOrNull { it.id == gameId }
            ?: return error("UNKNOWN", "We don't know this game yet. Connect once to refresh the menu.")
        if (!OfflineRules.isUnlocked(game, d, today)) {
            val msg = if (d.picks[today] == null) "Connect once to get today's thali."
            else "This game isn't on today's thali. Get the full buffet to play it any time."
            return error("LOCKED", msg)
        }
        val sessionId = UUID.randomUUID().toString()
        val seed = Random.nextInt(0, Int.MAX_VALUE).toLong()
        sessions[sessionId] = LocalSession(game.id, game.level, seed)
        return buildJsonObject {
            put("sessionId", sessionId)
            put("level", game.level)
            put("seed", seed)
            put("review", buildJsonArray { d.review[game.id].orEmpty().take(6).forEach { add(JsonPrimitive(it)) } })
            put("game", buildJsonObject {
                put("id", game.id)
                put("name", game.name)
                put("category", game.category)
                put("description", game.description)
                put("unscored", game.unscored)
            })
        }.toString()
    }

    fun finishGame(sessionId: String, resultJson: String): String {
        val session = sessions.remove(sessionId)
            ?: return error("UNKNOWN", "This game session has expired. Please start the game again.")
        val result = runCatching { json.parseToJsonElement(resultJson).jsonObject }.getOrElse { JsonObject(emptyMap()) }
        val score = (result.num("score") ?: 0.0).roundToInt().coerceAtLeast(0)
        val accuracy = (result.num("accuracy") ?: 0.0).coerceIn(0.0, 1.0)
        val durationMs = (result["durationMs"] as? JsonPrimitive)?.longOrNull ?: result.num("durationMs")?.toLong() ?: 0L
        val stats: JsonElement = result["stats"]?.takeIf { it is JsonObject } ?: JsonObject(emptyMap())
        val today = Dates.today()

        var out: JsonObject? = null
        cache.update { d ->
            val game = d.games.firstOrNull { it.id == session.gameId }
            val unscored = game?.unscored == true
            val levelBefore = session.level
            val levelAfter = if (unscored) levelBefore else OfflineRules.levelAfter(levelBefore, accuracy)
            val prevBest = game?.best
            val isBest = score > 0 && score > (prevBest ?: 0)
            val best = maxNullable(prevBest, score)

            // spaced repetition: anything answered drops out of today's due list; the server does the real scheduling on sync
            val answers = reviewAnswers(stats)
            val dueBefore = d.review[session.gameId].orEmpty()
            val review = if (answers.isEmpty()) d.review else d.review + (session.gameId to dueBefore.filterNot { it in answers.keys })
            val missed = answers.count { !it.value }
            val cleared = answers.count { it.value && it.key in dueBefore }

            val play = OutboxPlay(
                id = UUID.randomUUID().toString(), gameId = session.gameId, level = levelBefore, seed = session.seed,
                score = score, accuracy = accuracy, durationMs = durationMs, finishedAt = Dates.nowIso(), stats = stats,
            )
            val games = d.games.map { if (it.id == session.gameId) it.copy(level = levelAfter, best = best, playedToday = true) else it }
            val playedByDate = d.playedByDate.addAll(today, listOf(session.gameId))
            val picks = d.picks[today].orEmpty()
            val playedToday = playedByDate[today].orEmpty().toSet()

            out = buildJsonObject {
                put("score", score)
                put("accuracy", accuracy)
                put("best", best)
                put("isBest", isBest)
                put("levelBefore", levelBefore)
                put("levelAfter", levelAfter)
                put("bhejaScore", d.user?.bhejaScore ?: 0)
                put("daily", buildJsonObject {
                    put("done", picks.count { it in playedToday })
                    put("total", if (picks.isEmpty()) 3 else picks.size)
                })
                val next = picks.firstOrNull { it != session.gameId && it !in playedToday }
                put("nextGameId", next?.let { JsonPrimitive(it) } ?: JsonNull)
                put("offline", !isOnline())
                if (answers.isNotEmpty()) put("review", buildJsonObject { put("missed", missed); put("cleared", cleared); put("mastered", 0) })
            }
            d.copy(games = games, playedByDate = playedByDate, outbox = d.outbox + play, review = review)
        }
        onRecorded()
        return out.toString()
    }

    /** key -> answered right (a miss anywhere in the game wins). */
    private fun reviewAnswers(stats: JsonElement): Map<String, Boolean> {
        val list = (stats as? JsonObject)?.get("review") as? kotlinx.serialization.json.JsonArray ?: return emptyMap()
        val out = LinkedHashMap<String, Boolean>()
        list.forEach { e ->
            val o = e as? JsonObject ?: return@forEach
            val k = (o["k"] as? JsonPrimitive)?.takeIf { it.isString }?.content ?: return@forEach
            val ok = (o["ok"] as? JsonPrimitive)?.content == "true"
            out[k] = (out[k] ?: true) && ok
        }
        return out
    }

    // ---- daily puzzle: straight to the server (it needs the shared leaderboard) ----

    fun puzzleStart(gameId: String): String = remote { repo -> repo.puzzleStart(gameId) }

    fun puzzleFinish(sessionId: String, resultJson: String): String {
        val body = runCatching { json.parseToJsonElement(resultJson).jsonObject }.getOrElse { JsonObject(emptyMap()) }
        return remote { repo -> repo.puzzleFinish(sessionId, body) }.also { if (!it.contains("\"error\"")) onRecorded() }
    }

    private fun remote(block: suspend (Repository) -> Result<JsonObject>): String {
        val r = repo ?: return error("OFFLINE", "The daily puzzle needs a connection.")
        val res = kotlinx.coroutines.runBlocking(kotlinx.coroutines.Dispatchers.IO) { block(r) }
        return res.fold({ it.toString() }, { e ->
            val ae = e as? ApiException
            if (ae?.isNetwork == true) error("OFFLINE", "The daily puzzle needs a connection. Your thali games still work offline.")
            else error(ae?.code ?: "ERROR", e.message ?: "Something went wrong.")
        })
    }

    fun journalSave(kind: String, dataJson: String): String {
        val data = runCatching { json.parseToJsonElement(dataJson) }.getOrElse { JsonObject(emptyMap()) }
        val item = JournalItem(UUID.randomUUID().toString(), kind, data, Dates.nowIso())
        cache.update { d ->
            d.copy(
                journalOutbox = d.journalOutbox + QueuedJournal(item.id, kind, data, item.createdAt),
                journal = d.journal + (kind to (listOf(item) + d.journal[kind].orEmpty())),
            )
        }
        onRecorded()
        return entry(item).toString()
    }

    fun journalList(kind: String): String {
        val d = cache.data
        val queued = d.journalOutbox.filter { it.kind == kind }.map { JournalItem(it.clientId, it.kind, it.data, it.createdAt) }
        val all = (queued + d.journal[kind].orEmpty()).distinctBy { it.id }
            .sortedByDescending { Dates.parseInstant(it.createdAt)?.toEpochMilli() ?: 0L }
        return buildJsonArray { all.forEach { add(entry(it)) } }.toString()
    }

    private fun entry(e: JournalItem) = buildJsonObject {
        put("id", e.id)
        put("kind", e.kind)
        put("data", e.data)
        put("createdAt", e.createdAt)
    }

    private fun error(code: String, message: String) = buildJsonObject {
        put("error", code)
        put("message", message)
    }.toString()

    private fun JsonObject.num(key: String): Double? = (this[key] as? JsonPrimitive)?.doubleOrNull

}
