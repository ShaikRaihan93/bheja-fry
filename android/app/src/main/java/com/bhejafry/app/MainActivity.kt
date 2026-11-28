package com.bhejafry.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import kotlinx.coroutines.launch
import com.bhejafry.app.ui.nav.BhejaRoot
import com.bhejafry.app.ui.theme.BhejaFryTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        handleOpen(intent)
        setContent {
            BhejaFryTheme {
                BhejaRoot()
            }
        }
    }

    override fun onNewIntent(intent: android.content.Intent) {
        super.onNewIntent(intent)
        handleOpen(intent)
    }

    private fun handleOpen(intent: android.content.Intent?) {
        intent?.getStringExtra(EXTRA_OPEN)?.let { container.pendingOpen.value = it }
        intent?.removeExtra(EXTRA_OPEN)
        // QA only (debug builds): adb shell am start -n com.bhejafry.app/.MainActivity --ez bf_check_reminders true
        if (BuildConfig.DEBUG && intent?.getBooleanExtra("bf_check_reminders", false) == true) {
            intent.removeExtra("bf_check_reminders")
            container.appScope.launch {
                container.repository.refreshMe()
                kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) {
                    android.util.Log.i("BhejaReminders", "check -> " + container.reminders.check())
                }
            }
        }
    }

    companion object { const val EXTRA_OPEN = "bf_open" }

    override fun onResume() {
        super.onResume()
        container.sync.requestSync()   // also covers app start (sync is a no-op when logged out)
    }
}
