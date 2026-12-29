package com.bhejafry.app.ui.auth

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.ExperimentalAnimationApi
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowBack
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.Sms
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.Modifier
import androidx.compose.ui.autofill.AutofillNode
import androidx.compose.ui.autofill.AutofillType
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.layout.boundsInWindow
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.platform.LocalAutofill
import androidx.compose.ui.platform.LocalAutofillTree
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.bhejafry.app.data.User
import com.bhejafry.app.ui.theme.linkText
import com.bhejafry.app.ui.components.BigButton
import com.bhejafry.app.ui.components.IconBadge
import com.bhejafry.app.ui.nav.appViewModel
import com.bhejafry.app.ui.theme.Bheja
import com.bhejafry.app.ui.theme.Signal

@OptIn(ExperimentalAnimationApi::class)
@Composable
fun PhoneAuthScreen(onAuthenticated: (User) -> Unit, onBack: () -> Unit) {
    val vm = appViewModel { PhoneAuthViewModel(it.repository) }
    val s by vm.state.collectAsStateWithLifecycle()
    LaunchedEffect(s.signedIn) { s.signedIn?.let(onAuthenticated) }

    val back: () -> Unit = {
        when (s.step) {
            PhoneStep.PHONE -> onBack()
            PhoneStep.CODE -> vm.changeNumber()
            PhoneStep.NAME -> vm.backToCode()
        }
    }
    BackHandler { back() }

    Column(
        Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .imePadding(),
    ) {
        IconButton(onClick = back, modifier = Modifier.padding(4.dp)) { Icon(Icons.Rounded.ArrowBack, "Back") }
        Column(
            Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 24.dp),
        ) {
            IconBadge(Icons.Rounded.Sms, linkText(), Bheja.colors.primarySoft, size = 56.dp)
            Spacer(Modifier.height(16.dp))
            AnimatedContent(targetState = s.step, label = "step") { step ->
                Column {
                    when (step) {
                        PhoneStep.PHONE -> PhoneStepContent(s, vm)
                        PhoneStep.CODE -> CodeStepContent(s, vm)
                        PhoneStep.NAME -> NameStepContent(s, vm)
                    }
                }
            }
        }
    }
}

@Composable
private fun Title(title: String, subtitle: String) {
    Text(title, style = MaterialTheme.typography.headlineLarge)
    Spacer(Modifier.height(6.dp))
    Text(subtitle, style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
    Spacer(Modifier.height(24.dp))
}

@Composable
private fun ErrorBox(text: String?) {
    if (text == null) return
    Surface(color = MaterialTheme.colorScheme.errorContainer, shape = RoundedCornerShape(6.dp), modifier = Modifier.fillMaxWidth().padding(top = 16.dp)) {
        Row(Modifier.padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Rounded.ErrorOutline, null, tint = MaterialTheme.colorScheme.error, modifier = Modifier.size(20.dp))
            Spacer(Modifier.width(8.dp))
            Text(text, color = MaterialTheme.colorScheme.onErrorContainer, style = MaterialTheme.typography.bodyMedium)
        }
    }
}

@Composable
@OptIn(androidx.compose.ui.ExperimentalComposeUiApi::class)
private fun PhoneStepContent(s: PhoneUiState, vm: PhoneAuthViewModel) {
    val focus = remember { FocusRequester() }
    LaunchedEffect(Unit) { runCatching { focus.requestFocus() } }
    Title("Continue with phone", "We'll text you a 6-digit code. New here? This creates your account.")
    Row(verticalAlignment = Alignment.CenterVertically) {
        Surface(
            shape = RoundedCornerShape(6.dp),
            color = MaterialTheme.colorScheme.surfaceVariant,
            modifier = Modifier.height(56.dp),
        ) {
            Box(Modifier.padding(horizontal = 16.dp), contentAlignment = Alignment.Center) {
                Text("+91", style = MaterialTheme.typography.titleMedium)
            }
        }
        Spacer(Modifier.width(10.dp))
        OutlinedTextField(
            value = s.digits,
            onValueChange = vm::onDigits,
            placeholder = { Text("98765 43210") },
            singleLine = true,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number, imeAction = ImeAction.Done),
            // Some keyboards' number pads report the ✓ key as Go/Send or as a plain Enter key instead of Done: handle them all.
            keyboardActions = KeyboardActions(onDone = { vm.sendCode() }, onGo = { vm.sendCode() }, onSend = { vm.sendCode() }, onNext = { vm.sendCode() }),
            shape = RoundedCornerShape(6.dp),
            colors = OutlinedTextFieldDefaults.colors(
                focusedContainerColor = MaterialTheme.colorScheme.surface,
                unfocusedContainerColor = MaterialTheme.colorScheme.surface,
            ),
            modifier = Modifier.weight(1f).focusRequester(focus).semantics { contentDescription = "Mobile number" }
                .onPreviewKeyEvent { e ->
                    val enter = e.key == Key.Enter || e.key == Key.NumPadEnter
                    if (enter && e.type == KeyEventType.KeyUp) vm.sendCode()
                    enter
                },
        )
    }
    Text(
        "${s.digits.length}/10 digits", style = MaterialTheme.typography.bodySmall,
        color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(start = 76.dp, top = 4.dp),
    )
    ErrorBox(s.error)
    Spacer(Modifier.height(24.dp))
    BigButton("Send code", onClick = vm::sendCode, enabled = s.digits.length == 10, loading = s.loading)
}

@Composable
private fun CodeStepContent(s: PhoneUiState, vm: PhoneAuthViewModel) {
    Title("Enter the code", "Sent to ${formatPhone(s.phoneE164)}")
    OtpInput(code = s.code, onChange = vm::onCode, enabled = !s.loading)
    if (s.devCode != null) {
        Text(
            "Dev code: ${s.devCode}", style = MaterialTheme.typography.labelMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(top = 10.dp),
        )
    }
    s.info?.let { Text(it, style = MaterialTheme.typography.bodyMedium, color = Bheja.colors.success, modifier = Modifier.padding(top = 10.dp)) }
    ErrorBox(s.error)
    Spacer(Modifier.height(20.dp))
    BigButton("Verify", onClick = vm::verify, enabled = s.code.length == 6, loading = s.loading)
    Spacer(Modifier.height(8.dp))
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
        TextButton(onClick = vm::changeNumber, enabled = !s.loading) { Text("Change number") }
        TextButton(onClick = vm::resend, enabled = s.resendIn == 0 && !s.loading) {
            Text(
                if (s.resendIn > 0) "Resend in ${s.resendIn}s" else if (s.expired) "Send a new code" else "Resend code",
                fontWeight = FontWeight.Bold,
            )
        }
    }
}

@Composable
private fun NameStepContent(s: PhoneUiState, vm: PhoneAuthViewModel) {
    val focus = remember { FocusRequester() }
    LaunchedEffect(Unit) { runCatching { focus.requestFocus() } }
    Title("What should we call you?", "Welcome to the kitchen! Just a first name is fine.")
    OutlinedTextField(
        value = s.name,
        onValueChange = vm::onName,
        label = { Text("Name") },
        singleLine = true,
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words, imeAction = ImeAction.Done),
        keyboardActions = KeyboardActions(onDone = { vm.verify() }),
        shape = RoundedCornerShape(6.dp),
        colors = OutlinedTextFieldDefaults.colors(
            focusedContainerColor = MaterialTheme.colorScheme.surface,
            unfocusedContainerColor = MaterialTheme.colorScheme.surface,
        ),
        modifier = Modifier.fillMaxWidth().focusRequester(focus),
    )
    ErrorBox(s.error)
    Spacer(Modifier.height(24.dp))
    BigButton("Let's go", onClick = vm::verify, enabled = s.name.isNotBlank(), loading = s.loading)
}

private fun formatPhone(e164: String): String {
    val d = e164.removePrefix("+91")
    return if (d.length == 10 && e164.startsWith("+91")) "+91 ${d.take(5)} ${d.drop(5)}" else e164
}

/**
 * 6-box OTP input backed by one text field: typing auto-advances, paste and SMS autofill
 * (autofill hint smsOTPCode) fill all boxes at once, numeric keyboard.
 */
@OptIn(ExperimentalComposeUiApi::class)
@Composable
private fun OtpInput(code: String, onChange: (String) -> Unit, enabled: Boolean) {
    val focus = remember { FocusRequester() }
    val autofill = LocalAutofill.current
    val node = remember { AutofillNode(autofillTypes = listOf(AutofillType.SmsOtpCode), onFill = { onChange(it) }) }
    val tree = LocalAutofillTree.current
    DisposableEffect(node) { tree += node; onDispose { tree.children.remove(node.id) } }
    // Re-focus whenever the field becomes editable again (e.g. after a wrong code), so the user can just retype.
    LaunchedEffect(enabled) { if (enabled) runCatching { focus.requestFocus() } }

    BasicTextField(
        value = TextFieldValue(code, selection = TextRange(code.length)),
        onValueChange = { onChange(it.text) },
        enabled = enabled,
        singleLine = true,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword, imeAction = ImeAction.Done),
        modifier = Modifier
            .fillMaxWidth()
            .focusRequester(focus)
            .onGloballyPositioned { node.boundingBox = it.boundsInWindow() }
            .onFocusChanged { f ->
                autofill?.run { if (f.isFocused) requestAutofillForNode(node) else cancelAutofillForNode(node) }
            }
            .semantics { contentDescription = "6-digit code" },
        decorationBox = { inner ->
            Box {
                Box(Modifier.size(1.dp)) { inner() }   // the real field is invisible; boxes show the digits
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    repeat(6) { i ->
                        val active = i == code.length && enabled
                        val filled = i < code.length
                        Box(
                            Modifier
                                .weight(1f)
                                .aspectRatio(0.85f)
                                .clip(RoundedCornerShape(6.dp))
                                .background(if (filled) Bheja.colors.primarySoft else MaterialTheme.colorScheme.surface)
                                .border(
                                    BorderStroke(if (active) 2.dp else 1.dp, if (active) Signal else MaterialTheme.colorScheme.outline),
                                    RoundedCornerShape(6.dp),
                                ),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(code.getOrNull(i)?.toString() ?: "", style = MaterialTheme.typography.headlineMedium)
                        }
                    }
                }
            }
        },
    )
}
