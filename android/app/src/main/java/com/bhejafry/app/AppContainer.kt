package com.bhejafry.app

import android.content.Context
import com.bhejafry.app.billing.BillingManager
import com.bhejafry.app.data.ApiService
import com.bhejafry.app.data.CacheStore
import com.bhejafry.app.data.ConnectivityMonitor
import com.bhejafry.app.data.PlayEngine
import com.bhejafry.app.data.SyncManager
import com.bhejafry.app.data.Repository
import com.bhejafry.app.data.Session
import com.bhejafry.app.data.SettingsStore
import com.bhejafry.app.data.TokenStore
import com.jakewharton.retrofit2.converter.kotlinx.serialization.asConverterFactory
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import kotlinx.serialization.json.Json
import okhttp3.Interceptor
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Retrofit
import java.util.concurrent.TimeUnit

/** Tiny manual DI container, created once by [BhejaApp]. */
class AppContainer(context: Context) {
    val appScope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)

    val json = Json {
        ignoreUnknownKeys = true
        isLenient = true          // lets numeric ids/prices decode into String fields
        coerceInputValues = true
        explicitNulls = false
    }

    val baseUrl: String = BuildConfig.BASE_URL.trimEnd('/')

    val tokenStore = TokenStore(context)
    val settings = SettingsStore(context)
    val cache = CacheStore(context, json)
    val connectivity = ConnectivityMonitor(context)
    val session = Session(tokenStore, json, cache)

    private val authInterceptor = Interceptor { chain ->
        val token = tokenStore.token
        val req = chain.request()
        val authed = if (token != null) req.newBuilder().header("Authorization", "Bearer $token").build() else req
        val res = chain.proceed(authed)
        val path = req.url.encodedPath
        if (res.code == 401 && token != null && !path.startsWith("/api/auth/")) {
            // Token is missing/expired: drop it and send the user back to login.
            appScope.launch { if (tokenStore.token == token) session.logout() }
        }
        if (res.code == 403 && token != null && res.peekBody(2048).string().contains("ACCOUNT_DISABLED")) {
            // An admin disabled this account: sign out (the login screen shows the server's message on next try).
            appScope.launch { if (tokenStore.token == token) session.logout() }
        }
        res
    }

    private val okHttp = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .addInterceptor(authInterceptor)
        .apply {
            if (BuildConfig.DEBUG) addInterceptor(HttpLoggingInterceptor().setLevel(HttpLoggingInterceptor.Level.BASIC))
        }
        .build()

    val api: ApiService = Retrofit.Builder()
        .baseUrl("$baseUrl/")
        .client(okHttp)
        .addConverterFactory(json.asConverterFactory("application/json".toMediaType()))
        .build()
        .create(ApiService::class.java)

    val repository = Repository(api, session, json, cache)

    val billing = BillingManager(context, repository, appScope)

    val sync = SyncManager(repository, cache, session, appScope)

    /** Offline = no internet-capable network, or the server couldn't be reached on the last call. */
    val offline: StateFlow<Boolean> = combine(connectivity.online, repository.reachable) { online, reachable -> !online || !reachable }
        .stateIn(appScope, SharingStarted.Eagerly, !connectivity.online.value)

    val playEngine = PlayEngine(cache, json, isOnline = { !offline.value }, onRecorded = { sync.requestSync() }, repo = repository)

    val reminders = com.bhejafry.app.reminders.ReminderScheduler(context)

    /** Screen to open from a notification tap ("weekly"), consumed by the nav graph. */
    val pendingOpen = kotlinx.coroutines.flow.MutableStateFlow<String?>(null)

    init {
        repository.onChanged = { sync.requestSync() }
        repository.onRemindersChanged = { reminders.schedule() }
        connectivity.onRegained = { appScope.launch { sync.sync() } }
    }

    /** Games ship in the APK (assets/web) and are served by WebViewAssetLoader; no token in the URL. */
    fun playUrl(gameId: String, puzzle: Boolean = false): String =
        "https://$ASSET_HOST/play.html?game=${android.net.Uri.encode(gameId)}&android=1${if (puzzle) "&puzzle=1" else ""}"

    companion object { const val ASSET_HOST = "appassets.androidplatform.net" }
}
