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
)

class AuthViewModel(private val repo: Repository) : ViewModel() {
    private val _state = MutableStateFlow(AuthUiState())
    val state: StateFlow<AuthUiState> = _state.asStateFlow()

    fun toggleMode() = _state.update { AuthUiState(registerMode = !it.registerMode, email = it.email) }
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
                        "Can't reach the Bheja Fry server at ${com.bhejafry.app.BuildConfig.BASE_URL}. Check you're on the same Wi-Fi as the server (or online). ${if (s.registerMode) "Creating an account" else "Logging in"} needs the server once; after that Bheja Fry works offline."
                    else e.message ?: "Something went wrong"
                    _state.update { it.copy(loading = false, formError = msg) }
                }
        }
    }
}
