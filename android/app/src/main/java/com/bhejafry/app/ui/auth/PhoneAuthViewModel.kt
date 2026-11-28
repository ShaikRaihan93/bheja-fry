package com.bhejafry.app.ui.auth

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.bhejafry.app.data.ApiException
import com.bhejafry.app.data.OtpRequestResponse
import com.bhejafry.app.data.Repository
import com.bhejafry.app.data.User
import com.bhejafry.app.data.serverUnreachableMessage
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

enum class PhoneStep { PHONE, CODE, NAME }

data class PhoneUiState(
    val step: PhoneStep = PhoneStep.PHONE,
    val digits: String = "",
    val phoneE164: String = "",
    val code: String = "",
    val name: String = "",
    val loading: Boolean = false,
    val error: String? = null,
    val info: String? = null,
    val resendIn: Int = 0,
    val devCode: String? = null,
    val expired: Boolean = false,
    val signedIn: User? = null,
)

/** Phone + OTP sign-in (docs/AUTH_SSO.md). Login and registration are one step; new numbers are asked for a name. */
class PhoneAuthViewModel(private val repo: Repository) : ViewModel() {
    private val _state = MutableStateFlow(PhoneUiState())
    val state: StateFlow<PhoneUiState> = _state.asStateFlow()
    private var countdown: Job? = null

    fun onDigits(v: String) = _state.update { it.copy(digits = v.filter(Char::isDigit).take(10), error = null) }
    fun onName(v: String) = _state.update { it.copy(name = v, error = null) }

    fun sendCode() {
        val s = _state.value
        if (s.loading) return
        if (s.digits.length != 10) { _state.update { it.copy(error = "Enter your 10-digit mobile number.") }; return }
        request(s.digits, fromCodeStep = false)
    }

    fun resend() {
        val s = _state.value
        if (s.loading || s.resendIn > 0) return
        request(s.digits, fromCodeStep = true)
    }

    private fun request(digits: String, fromCodeStep: Boolean) {
        _state.update { it.copy(loading = true, error = null, info = null) }
        viewModelScope.launch {
            repo.otpRequest(digits)
                .onSuccess { r -> onCodeSent(r, fromCodeStep) }
                .onFailure { e ->
                    val err = e as? ApiException
                    when (err?.code) {
                        "OTP_TOO_SOON" -> {
                            val wait = err.retryInSec ?: 30
                            startCountdown(wait)
                            // A code was sent moments ago: let the user type it in.
                            _state.update {
                                it.copy(
                                    loading = false, step = PhoneStep.CODE,
                                    phoneE164 = it.phoneE164.ifBlank { "+91$digits" },
                                    error = "A code was just sent. You can ask for another in ${wait}s.",
                                )
                            }
                        }
                        else -> _state.update { it.copy(loading = false, error = messageFor(e, "Phone sign-in")) }
                    }
                }
        }
    }

    private fun onCodeSent(r: OtpRequestResponse, resent: Boolean) {
        startCountdown(r.resendInSec)
        _state.update {
            it.copy(
                loading = false, step = PhoneStep.CODE, phoneE164 = r.phone.ifBlank { "+91${it.digits}" },
                devCode = r.devCode, code = r.devCode.orEmpty(),   // dev mode: pre-fill (user still taps Verify)
                expired = false, error = null, info = if (resent) "New code sent." else null,
            )
        }
    }

    private fun startCountdown(seconds: Int) {
        countdown?.cancel()
        _state.update { it.copy(resendIn = seconds.coerceAtLeast(0)) }
        countdown = viewModelScope.launch {
            while (_state.value.resendIn > 0) {
                delay(1000)
                _state.update { it.copy(resendIn = (it.resendIn - 1).coerceAtLeast(0)) }
            }
        }
    }

    /** Typed or pasted code; verifies automatically once 6 digits are entered. */
    fun onCode(v: String) {
        val code = v.filter(Char::isDigit).take(6)
        val before = _state.value.code
        _state.update { it.copy(code = code, error = null, info = null) }
        if (code.length == 6 && code != before) verify()
    }

    fun verify() {
        val s = _state.value
        if (s.loading || s.code.length != 6) return
        val name = if (s.step == PhoneStep.NAME) s.name.trim() else null
        if (s.step == PhoneStep.NAME && name.isNullOrBlank()) { _state.update { it.copy(error = "What should we call you?") }; return }
        _state.update { it.copy(loading = true, error = null, info = null) }
        viewModelScope.launch {
            repo.otpVerify(s.phoneE164, s.code, name)
                .onSuccess { user -> _state.update { it.copy(loading = false, signedIn = user) } }
                .onFailure { e ->
                    val err = e as? ApiException
                    _state.update {
                        when (err?.code) {
                            // New number: the code is still valid; ask for a name and verify again with it.
                            "NAME_REQUIRED" -> it.copy(loading = false, step = PhoneStep.NAME)
                            "OTP_INVALID" -> it.copy(
                                loading = false, step = PhoneStep.CODE, code = "",
                                error = "That code doesn't match." + (err.attemptsLeft?.let { n -> " $n ${if (n == 1) "attempt" else "attempts"} left." } ?: ""),
                            )
                            "OTP_EXPIRED" -> it.copy(
                                loading = false, step = PhoneStep.CODE, code = "", expired = true,
                                error = "This code has expired or was used up. Request a new one.",
                            )
                            else -> it.copy(loading = false, error = messageFor(e, "Phone sign-in"))
                        }
                    }
                }
        }
    }

    fun changeNumber() = _state.update {
        it.copy(step = PhoneStep.PHONE, code = "", devCode = null, error = null, info = null, expired = false)
    }

    fun backToCode() = _state.update { it.copy(step = PhoneStep.CODE, error = null) }

    private fun messageFor(e: Throwable, what: String): String {
        val err = e as? ApiException
        return if (err?.isNetwork == true) serverUnreachableMessage(what) else e.message ?: "Something went wrong."
    }
}
