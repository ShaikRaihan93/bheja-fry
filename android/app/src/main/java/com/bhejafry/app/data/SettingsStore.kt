package com.bhejafry.app.data

import android.content.Context
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/** Local, non-secret preferences. */
class SettingsStore(context: Context) {
    private val prefs = context.getSharedPreferences("bf_settings", Context.MODE_PRIVATE)

    private val _soundOn = MutableStateFlow(prefs.getBoolean(KEY_SOUND, true))
    val soundOn: StateFlow<Boolean> = _soundOn.asStateFlow()

    var onboardingSeen: Boolean
        get() = prefs.getBoolean(KEY_ONBOARDING, false)
        set(value) { prefs.edit().putBoolean(KEY_ONBOARDING, value).apply() }

    fun setSoundOn(on: Boolean) {
        prefs.edit().putBoolean(KEY_SOUND, on).apply()
        _soundOn.value = on
    }

    private companion object {
        const val KEY_SOUND = "sound_on"
        const val KEY_ONBOARDING = "onboarding_seen"
    }
}
