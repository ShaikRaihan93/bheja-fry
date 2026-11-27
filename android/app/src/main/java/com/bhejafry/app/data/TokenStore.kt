package com.bhejafry.app.data

import android.content.Context
import android.content.SharedPreferences
import android.util.Log
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKeys

/** JWT + cached user, stored with EncryptedSharedPreferences (falls back to private prefs if the keystore misbehaves). */
class TokenStore(context: Context) {
    private val prefs: SharedPreferences = try {
        EncryptedSharedPreferences.create(
            "bf_secure",
            MasterKeys.getOrCreate(MasterKeys.AES256_GCM_SPEC),
            context,
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
            EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM,
        )
    } catch (e: Exception) {
        Log.w("TokenStore", "Encrypted prefs unavailable, using private prefs", e)
        context.getSharedPreferences("bf_secure_fallback", Context.MODE_PRIVATE)
    }

    @Volatile var token: String? = prefs.getString(KEY_TOKEN, null)
        private set

    var cachedUserJson: String?
        get() = prefs.getString(KEY_USER, null)
        set(value) { prefs.edit().putString(KEY_USER, value).apply() }

    fun save(token: String) {
        this.token = token
        prefs.edit().putString(KEY_TOKEN, token).apply()
    }

    fun clear() {
        token = null
        prefs.edit().clear().apply()
    }

    private companion object {
        const val KEY_TOKEN = "jwt"
        const val KEY_USER = "user"
    }
}
