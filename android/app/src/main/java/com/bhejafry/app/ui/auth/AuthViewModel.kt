package com.bhejafry.app.ui.auth

import android.util.Patterns
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.bhejafry.app.data.Repository
import com.bhejafry.app.data.User
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class AuthUiState(
    val registerMode: Boolean = false,
    val name: String = "",
    val email: String = "",
    val password: String = "",
    val nameError: String? = null,
    val emailError: String? = null,
    val passwordError: String? = null,
    val formError: String? = null,
    val loading: Boolean = false,
    val signedIn: User? = null,
    /** From GET /api/auth/config; null = hide the Google button. */
    val googleClientId: String? = null,
    val phoneEnabled: Boolean = true,
    val googleLoading: Boolean = false,
)

class AuthViewModel(private val repo: Repository) : ViewModel() {
    private val _state = MutableStateFlow(AuthUiState())
    val state: StateFlow<AuthUiState> = _state.asStateFlow()

    init { loadConfig() }

    fun loadConfig() {
        viewModelScope.launch {
            repo.authConfig().onSuccess { cfg ->
                _state.update { it.copy(googleClientId = cfg.googleClientId?.takeIf { id -> id.isNotBlank() }, phoneEnabled = cfg.phoneOtp) }
            }
        }
    }

    fun setError(msg: String?) = _state.update { it.copy(formError = msg, googleLoading = false) }
    fun setGoogleLoading(on: Boolean) = _state.update { it.copy(googleLoading = on, formError = null) }

    fun signInWithGoogle(idToken: String) {
        _state.update { it.copy(googleLoading = true, formError = null) }
        viewModelScope.launch {
            repo.googleSignIn(idToken)
                .onSuccess { user -> _state.update { it.copy(googleLoading = false, signedIn = user) } }
                .onFailure { e ->
                    val err = e as? com.bhejafry.app.data.ApiException
                    val msg = when {
                        err?.isNetwork == true -> com.bhejafry.app.data.serverUnreachableMessage("Signing in with Google")
                        err?.code == "GOOGLE_INVALID" -> "Google couldn't confirm that account. Please try again."
                        err?.code == "GOOGLE_DISABLED" -> "Google sign-in isn't switched on for this server yet."
                        else -> e.message ?: "Google sign-in failed."
                    }
                    _state.update { it.copy(googleLoading = false, formError = msg) }
                }
        }
    }

    fun toggleMode() = _state.update {
        AuthUiState(registerMode = !it.registerMode, email = it.email, googleClientId = it.googleClientId, phoneEnabled = it.phoneEnabled)
    }
    fun onName(v: String) = _state.update { it.copy(name = v, nameError = null, formError = null) }
    fun onEmail(v: String) = _state.update { it.copy(email = v, emailError = null, formError = null) }
    fun onPassword(v: String) = _state.update { it.copy(password = v, passwordError = null, formError = null) }

    fun submit() {
        val s = _state.value
        if (s.loading) return
        val nameErr = if (s.registerMode && s.name.isBlank()) "What should we call you?" else null
        val emailErr = when {
            s.email.isBlank() -> "Email is required"
            !Patterns.EMAIL_ADDRESS.matcher(s.email.trim()).matches() -> "That email looks a bit kaccha"
            else -> null
        }
        val passErr = when {
            s.password.isEmpty() -> "Password is required"
            s.registerMode && s.password.length < 8 -> "At least 8 characters, please"
            else -> null
        }
        if (nameErr != null || emailErr != null || passErr != null) {
            _state.update { it.copy(nameError = nameErr, emailError = emailErr, passwordError = passErr) }
            return
        }
        _state.update { it.copy(loading = true, formError = null) }
        viewModelScope.launch {
            val result = if (s.registerMode) repo.register(s.name, s.email, s.password) else repo.login(s.email, s.password)
            result
                .onSuccess { user -> _state.update { it.copy(loading = false, signedIn = user) } }
                .onFailure { e ->
                    val msg = if ((e as? com.bhejafry.app.data.ApiException)?.code == "NETWORK")
                        com.bhejafry.app.data.serverUnreachableMessage(if (s.registerMode) "Creating an account" else "Logging in")
                    else e.message ?: "Something went wrong"
                    _state.update { it.copy(loading = false, formError = msg) }
                }
        }
    }
}
