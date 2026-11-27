package com.bhejafry.app.data

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

sealed interface AuthState {
    data object LoggedOut : AuthState
    data class LoggedIn(val user: User) : AuthState
}

/** Single source of truth for "who is signed in". A 401 anywhere calls [logout]. */
class Session(private val tokens: TokenStore, private val json: Json, private val cache: CacheStore) {

    private val _state = MutableStateFlow(initialState())
    val state: StateFlow<AuthState> = _state.asStateFlow()

    val token: String? get() = tokens.token
    val user: User? get() = (state.value as? AuthState.LoggedIn)?.user

    private fun initialState(): AuthState {
        if (tokens.token.isNullOrBlank()) return AuthState.LoggedOut
        val cached = cache.data.user
            ?: tokens.cachedUserJson?.let { runCatching { json.decodeFromString<User>(it) }.getOrNull() }
        return AuthState.LoggedIn(cached ?: User())
    }

    fun signIn(token: String, user: User) {
        tokens.save(token)
        cache.prepareForUser(user.id)
        updateUser(user)
    }

    fun updateUser(user: User) {
        if (tokens.token.isNullOrBlank()) return
        tokens.cachedUserJson = json.encodeToString(user)
        cache.setUser(user)
        _state.value = AuthState.LoggedIn(user)
    }

    fun logout() {
        tokens.clear()
        cache.clearOnLogout()
        _state.value = AuthState.LoggedOut
    }
}
