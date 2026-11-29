package com.bhejafry.app.data

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.serialization.json.Json
import retrofit2.HttpException
import java.io.IOException

class ApiException(
    val code: String?,
    override val message: String,
    val status: Int = 0,
    val attemptsLeft: Int? = null,
    val retryInSec: Int? = null,
) : Exception(message) {
    val isNetwork: Boolean get() = code == "NETWORK"
}

/** Shared "server unreachable" text for flows that need the server (login, Google, phone OTP). */
fun serverUnreachableMessage(what: String): String =
    "Can't reach the Bheja Fry server at ${com.bhejafry.app.BuildConfig.BASE_URL}. Check you're on the same Wi-Fi as the server (or online). $what needs the server once; after that Bheja Fry works offline."

class Repository(
    private val api: ApiService,
    private val session: Session,
    private val json: Json,
    private val cache: CacheStore,
) {
    /** false after a network failure, true again after any server response. Network failures never log out. */
    private val _reachable = MutableStateFlow(true)
    val reachable: StateFlow<Boolean> = _reachable.asStateFlow()

    /** Set by AppContainer: kicks a background sync when something changed server-side. */
    var onChanged: (() -> Unit)? = null

    /** Bumped whenever something changed server-side (game finished, purchase...) so screens reload. */
    private val _refreshTick = MutableStateFlow(0)
    val refreshTick: StateFlow<Int> = _refreshTick.asStateFlow()

    fun requestRefresh() { _refreshTick.value = _refreshTick.value + 1; onChanged?.invoke() }

    suspend fun <T> call(block: suspend ApiService.() -> T): Result<T> = try {
        Result.success(api.block()).also { _reachable.value = true }
    } catch (e: HttpException) {
        _reachable.value = true
        val body = runCatching {
            e.response()?.errorBody()?.string()?.let { json.decodeFromString(ApiErrorBody.serializer(), it) }
        }.getOrNull()
        val msg = when {
            e.code() == 401 -> body?.message ?: "Your session expired. Please log in again."
            !body?.message.isNullOrBlank() -> body!!.message!!
            e.code() >= 500 -> "The Bheja kitchen is having a moment (${e.code()}). Try again shortly."
            else -> "Something went wrong (${e.code()})."
        }
        Result.failure(ApiException(body?.error, msg, e.code(), body?.attemptsLeft, body?.retryInSec))
    } catch (e: IOException) {
        _reachable.value = false
        Result.failure(ApiException("NETWORK", "Can't reach the Bheja Fry server. Check your connection and try again."))
    } catch (e: kotlinx.serialization.SerializationException) {
        Result.failure(ApiException("PARSE", "Got an unexpected reply from the server."))
    } catch (e: IllegalArgumentException) {
        Result.failure(ApiException("PARSE", "Got an unexpected reply from the server."))
    }

    suspend fun login(email: String, password: String): Result<User> =
        call { login(LoginRequest(email.trim(), password)) }.map { session.signIn(it.token, it.user); onChanged?.invoke(); it.user }

    suspend fun register(name: String, email: String, password: String): Result<User> =
        call { register(RegisterRequest(name.trim(), email.trim(), password)) }.map { session.signIn(it.token, it.user); onChanged?.invoke(); it.user }

    suspend fun authConfig() = call { authConfig() }

    suspend fun googleSignIn(idToken: String): Result<User> =
        call { google(GoogleAuthRequest(idToken)) }.map { session.signIn(it.token, it.user); onChanged?.invoke(); it.user }

    suspend fun otpRequest(phone: String) = call { otpRequest(OtpRequest(phone)) }

    suspend fun otpVerify(phone: String, code: String, name: String?): Result<User> =
        call { otpVerify(OtpVerifyRequest(phone, code, name?.trim()?.ifBlank { null })) }
            .map { session.signIn(it.token, it.user); onChanged?.invoke(); it.user }

    suspend fun updateName(name: String): Result<User> = call { updateMe(UpdateMeRequest(name.trim())) }.onSuccess { session.updateUser(it) }

    suspend fun setReminders(update: RemindersUpdate): Result<User> =
        call { setReminders(update) }.onSuccess { session.updateUser(it); onRemindersChanged?.invoke() }

    /** Set by AppContainer: reschedules reminder checks after settings change. */
    var onRemindersChanged: (() -> Unit)? = null

    suspend fun weekly(weeksAgo: Int) = call { weekly(weeksAgo) }

    suspend fun refreshMe(): Result<User> = call { me() }.onSuccess { session.updateUser(it) }

    suspend fun setGoals(goals: List<String>, adhdMode: Boolean): Result<User> =
        call { setGoals(GoalsRequest(goals, adhdMode)) }.onSuccess { session.updateUser(it); requestRefresh() }

    // Every successful read also fills the offline cache.
    suspend fun games() = call { games() }.onSuccess { cache.applyGames(it) }
    suspend fun daily() = call { daily() }.onSuccess { cache.applyDaily(it) }
    suspend fun upcoming(days: Int = 7) = call { upcoming(days) }.onSuccess { cache.applyUpcoming(it) }
    suspend fun stats() = call { stats() }.onSuccess { cache.applyStats(it) }
    suspend fun billingConfig() = call { billingConfig() }.onSuccess { cache.applyBillingConfig(it) }
    suspend fun review() = call { review() }.onSuccess { cache.applyReview(it) }
    /** Online only: the shared puzzle and its leaderboard. */
    suspend fun puzzle() = call { puzzle() }
    suspend fun puzzleStart(gameId: String) = call { startPuzzle(gameId, PuzzleStartRequest(puzzle = true)) }
    suspend fun puzzleFinish(sessionId: String, body: kotlinx.serialization.json.JsonObject) = call { finishPlay(sessionId, body) }
    suspend fun journalList(kind: String) = call { journalList(kind) }.onSuccess { cache.applyJournal(kind, it) }

    suspend fun syncPlays(plays: List<OutboxPlay>) = call { syncPlays(SyncPlaysRequest(plays)) }
    suspend fun journalAdd(q: QueuedJournal) = call { journalAdd(JournalAddRequest(q.kind, q.data, q.clientId)) }

    suspend fun verifyGooglePurchase(productId: String, token: String): Result<User> =
        call { verifyGoogle(VerifyRequest(productId, token)) }.onSuccess { session.updateUser(it); requestRefresh() }

    suspend fun devActivate(plan: String): Result<User> =
        call { devActivate(PlanRequest(plan)) }.onSuccess { session.updateUser(it); requestRefresh() }

    suspend fun devCancel(): Result<User> =
        call { devCancel() }.onSuccess { session.updateUser(it); requestRefresh() }
}
