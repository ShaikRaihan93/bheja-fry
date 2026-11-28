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
        container = AppContainer(this)
        container.reminders.schedule()
    }
}

val Context.container: AppContainer get() = (applicationContext as BhejaApp).container
