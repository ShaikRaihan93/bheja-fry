package com.bhejafry.app.ui.profile

import androidx.compose.ui.semantics.contentDescription

import androidx.compose.ui.semantics.semantics

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Bolt
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Key
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.OutlinedTextField
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Flag
import androidx.compose.material.icons.rounded.Logout
import androidx.compose.material.icons.rounded.VolumeUp
import androidx.compose.material.icons.rounded.WorkspacePremium
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.bhejafry.app.BuildConfig
import com.bhejafry.app.ui.theme.Ink
import com.bhejafry.app.container
import com.bhejafry.app.data.AuthState
import com.bhejafry.app.ui.components.Category
import com.bhejafry.app.ui.components.WellbeingNote
import com.bhejafry.app.ui.theme.Bheja
import com.bhejafry.app.ui.theme.Signal
import com.bhejafry.app.ui.theme.linkText
import kotlinx.coroutines.launch

@Composable
fun ProfileScreen(onPremium: () -> Unit, onEditGoals: () -> Unit) {
    val c = LocalContext.current.container
    val auth by c.session.state.collectAsStateWithLifecycle()
    val sound by c.settings.soundOn.collectAsStateWithLifecycle()
    val offline by c.offline.collectAsStateWithLifecycle()
    val user = (auth as? AuthState.LoggedIn)?.user ?: return
    var confirmLogout by remember { mutableStateOf(false) }
    var editName by remember { mutableStateOf(false) }
    var adhdSaving by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    Column(
        Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 20.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Text("Profile", style = MaterialTheme.typography.headlineLarge)

        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(64.dp).clip(CircleShape).background(Signal), contentAlignment = Alignment.Center) {
                Text(
                    user.name.trim().firstOrNull()?.uppercase() ?: "B",
                    style = MaterialTheme.typography.headlineMedium, color = com.bhejafry.app.ui.theme.Ink,
                )
            }
            Spacer(Modifier.width(14.dp))
            Column(Modifier.weight(1f)) {
                Text(user.name.ifBlank { "Bheja buddy" }, style = MaterialTheme.typography.titleLarge, maxLines = 1, overflow = TextOverflow.Ellipsis)
                listOfNotNull(user.email?.takeIf { it.isNotBlank() }, user.phone?.takeIf { it.isNotBlank() }?.let(::prettyPhone)).forEach { line ->
                    Text(line, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
            }
        }

        // Plan
        Surface(
            onClick = onPremium,
            shape = MaterialTheme.shapes.large,
            color = if (user.premium) Bheja.colors.goldSoft else MaterialTheme.colorScheme.surface,
            border = BorderStroke(1.dp, if (user.premium) Bheja.colors.gold else MaterialTheme.colorScheme.outlineVariant),
        ) {
            Row(Modifier.fillMaxWidth().padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Rounded.WorkspacePremium, null, tint = if (user.premium) Bheja.colors.gold else MaterialTheme.colorScheme.onSurfaceVariant)
                Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f)) {
                    Text(if (user.premium) "Premium: first class" else "Free plan", style = MaterialTheme.typography.titleMedium)
                    Text(
                        when {
                            user.premium && user.premiumUntil != null -> "Active until ${user.premiumUntil.take(10)}"
                            user.premium -> "All games unlocked"
                            else -> "3 free games a day. Upgrade for everything."
                        },
                        style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
                if (!user.premium) Text("Upgrade", style = MaterialTheme.typography.labelLarge, color = linkText())
            }
        }

        // Account
        Group {
            SettingRow(Icons.Rounded.Edit, "Name", subtitle = user.name.ifBlank { "Not set" }, onClick = if (offline) null else ({ editName = true })) {
                if (offline) Text("Needs internet", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                else Text("Edit", style = MaterialTheme.typography.labelLarge, color = linkText())
            }
            SettingRow(Icons.Rounded.Key, "Sign-in methods", subtitle = authMethodsLabel(user.authMethods)) { }
        }

        // Goals
        Group {
            SettingRow(Icons.Rounded.Flag, "Goals", subtitle = if (offline) "Changing goals needs internet" else null, onClick = if (offline) null else onEditGoals) {
                Text(
                    user.goals.joinToString(", ") { Category.of(it).label }.ifBlank { "Not set" },
                    style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.width(140.dp),
                )
                Icon(Icons.Rounded.ChevronRight, null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            SettingRow(Icons.Rounded.Bolt, "ADHD-friendly Focus mode", subtitle = "Shorter sprints, more instant feedback, attention-first picks") {
                Switch(
                    checked = user.adhdMode,
                    enabled = !adhdSaving && !offline && user.goals.isNotEmpty(),
                    onCheckedChange = { on ->
                        adhdSaving = true
                        scope.launch { c.repository.setGoals(user.goals, on); adhdSaving = false }
                    },
                    colors = SwitchDefaults.colors(checkedTrackColor = Signal),
                    // TalkBack reads the setting name with the switch's role and on/off state
                    modifier = Modifier.semantics { contentDescription = "ADHD-friendly Focus mode" },
                )
            }
            SettingRow(Icons.Rounded.VolumeUp, "Game sounds") {
                Switch(checked = sound, onCheckedChange = c.settings::setSoundOn, colors = SwitchDefaults.colors(checkedTrackColor = Signal),
                    modifier = Modifier.semantics { contentDescription = "Game sounds" })
            }
        }

        RemindersSection(user.reminders, offline)

        WellbeingNote()

        Surface(
            onClick = { confirmLogout = true },
            shape = MaterialTheme.shapes.large,
            color = MaterialTheme.colorScheme.surface,
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        ) {
            Row(Modifier.fillMaxWidth().padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Rounded.Logout, null, tint = MaterialTheme.colorScheme.error)
                Spacer(Modifier.width(12.dp))
                Text("Log out", style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.error)
            }
        }

        Text(
            "Bheja Fry ${BuildConfig.VERSION_NAME}" + if (BuildConfig.DEBUG) "  ·  ${BuildConfig.BASE_URL}" else "",
            style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.fillMaxWidth().padding(top = 4.dp),
        )
        Spacer(Modifier.height(8.dp))
    }

    if (editName) {
        EditNameDialog(
            initial = user.name,
            onDismiss = { editName = false },
            onSave = { newName, done -> scope.launch { done(c.repository.updateName(newName).exceptionOrNull()?.message) } },
            onSaved = { editName = false },
        )
    }

    if (confirmLogout) {
        AlertDialog(
            onDismissRequest = { confirmLogout = false },
            title = { Text("Log out?") },
            text = { Text("Your streak stays safe on the server. Come back soon!") },
            confirmButton = {
                TextButton(onClick = { confirmLogout = false; c.session.logout() }) {
                    Text("Log out", color = MaterialTheme.colorScheme.error, fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = { TextButton(onClick = { confirmLogout = false }) { Text("Stay") } },
        )
    }
}

private fun prettyPhone(e164: String): String {
    val d = e164.removePrefix("+91")
    return if (e164.startsWith("+91") && d.length == 10) "+91 ${d.take(5)} ${d.drop(5)}" else e164
}

private fun authMethodsLabel(methods: List<String>): String =
    methods.map {
        when (it.lowercase()) {
            "password" -> "Email & password"
            "google" -> "Google"
            "phone" -> "Phone (OTP)"
            else -> it.replaceFirstChar { c -> c.uppercase() }
        }
    }.ifEmpty { listOf("Email & password") }.joinToString(" · ")

@Composable
private fun EditNameDialog(
    initial: String,
    onDismiss: () -> Unit,
    onSave: (String, (String?) -> Unit) -> Unit,
    onSaved: () -> Unit,
) {
    var name by remember { mutableStateOf(initial) }
    var saving by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    AlertDialog(
        onDismissRequest = { if (!saving) onDismiss() },
        title = { Text("Edit name") },
        text = {
            OutlinedTextField(
                value = name, onValueChange = { name = it.take(60); error = null },
                label = { Text("Name") }, singleLine = true, isError = error != null,
                supportingText = error?.let { e -> { Text(e) } },
                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words),
            )
        },
        confirmButton = {
            TextButton(
                enabled = name.isNotBlank() && !saving,
                onClick = {
                    saving = true
                    onSave(name) { err -> saving = false; if (err == null) onSaved() else error = err }
                },
            ) { Text(if (saving) "Saving..." else "Save", fontWeight = FontWeight.Bold) }
        },
        dismissButton = { TextButton(onClick = onDismiss, enabled = !saving) { Text("Cancel") } },
    )
}

@Composable
private fun Group(content: @Composable () -> Unit) {
    Surface(
        shape = MaterialTheme.shapes.large,
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
    ) { Column { content() } }
}

@Composable
private fun SettingRow(
    icon: ImageVector,
    title: String,
    subtitle: String? = null,
    onClick: (() -> Unit)? = null,
    trailing: @Composable () -> Unit,
) {
    val rowContent: @Composable () -> Unit = {
        Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(36.dp).clip(RoundedCornerShape(6.dp)).background(Bheja.colors.primarySoft), contentAlignment = Alignment.Center) {
                Icon(icon, null, tint = linkText(), modifier = Modifier.size(20.dp))
            }
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Text(title, style = MaterialTheme.typography.titleSmall)
                if (subtitle != null) Text(subtitle, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            Spacer(Modifier.width(8.dp))
            trailing()
        }
    }
    if (onClick != null) Surface(onClick = onClick, color = Color.Transparent) { rowContent() } else rowContent()
}
