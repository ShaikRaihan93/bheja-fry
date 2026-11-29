package com.bhejafry.app

import android.app.Application
import android.content.Context

class BhejaApp : Application() {
    lateinit var container: AppContainer
        private set

    override fun onCreate() {
        super.onCreate()
        // Debug builds only: lets chrome://inspect attach to the game WebView for QA.
        if (BuildConfig.DEBUG) android.webkit.WebView.setWebContentsDebuggingEnabled(true)
        // Crash and error reports, only when a DSN was built in. No personal data (no user, IP or screenshots).
        if (BuildConfig.SENTRY_DSN.isNotBlank()) {
            io.sentry.android.core.SentryAndroid.init(this) { o ->
                o.dsn = BuildConfig.SENTRY_DSN
                o.environment = if (BuildConfig.DEBUG) "debug" else "production"
                o.release = "bhejafry-android@${BuildConfig.VERSION_NAME}+${BuildConfig.VERSION_CODE}"
                o.isSendDefaultPii = false
                o.tracesSampleRate = 0.0
            }
        }
        container = AppContainer(this)
        container.reminders.schedule()
    }
}

val Context.container: AppContainer get() = (applicationContext as BhejaApp).container
