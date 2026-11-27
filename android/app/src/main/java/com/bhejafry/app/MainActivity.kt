package com.bhejafry.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import com.bhejafry.app.ui.nav.BhejaRoot
import com.bhejafry.app.ui.theme.BhejaFryTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            BhejaFryTheme {
                BhejaRoot()
            }
        }
    }

    override fun onResume() {
        super.onResume()
        container.sync.requestSync()   // also covers app start (sync is a no-op when logged out)
    }
}
