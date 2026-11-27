package com.bhejafry.app.ui.profile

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
import com.bhejafry.app.container
import com.bhejafry.app.data.AuthState
import com.bhejafry.app.ui.components.Category
import com.bhejafry.app.ui.components.WellbeingNote
import com.bhejafry.app.ui.theme.Bheja
import com.bhejafry.app.ui.theme.Saffron
import kotlinx.coroutines.launch

@Composable
fun ProfileScreen(onPremium: () -> Unit, onEditGoals: () -> Unit) {
    val c = LocalContext.current.container
    val auth by c.session.state.collectAsStateWithLifecycle()
    val sound by c.settings.soundOn.collectAsStateWithLifecycle()
    val offline by c.offline.collectAsStateWithLifecycle()
    val user = (auth as? AuthState.LoggedIn)?.user ?: return
    var confirmLogout by remember { mutableStateOf(false) }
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
            Box(Modifier.size(64.dp).clip(CircleShape).background(Saffron), contentAlignment = Alignment.Center) {
                Text(
                    user.name.trim().firstOrNull()?.uppercase() ?: "B",
                    style = MaterialTheme.typography.headlineMedium, color = Color.White,
                )
            }
            Spacer(Modifier.width(14.dp))
            Column(Modifier.weight(1f)) {
                Text(user.name.ifBlank { "Bheja buddy" }, style = MaterialTheme.typography.titleLarge, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(user.email, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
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
                    Text(if (user.premium) "Premium: full buffet" else "Free: today's thali", style = MaterialTheme.typography.titleMedium)
                    Text(
                        when {
                            user.premium && user.premiumUntil != null -> "Active until ${user.premiumUntil.take(10)}"
                            user.premium -> "All games unlocked"
                            else -> "3 free games a day. Upgrade for everything."
                        },
                        style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
                if (!user.premium) Text("Upgrade", style = MaterialTheme.typography.labelLarge, color = Saffron)
            }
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
                    colors = SwitchDefaults.colors(checkedTrackColor = Saffron),
                )
            }
            SettingRow(Icons.Rounded.VolumeUp, "Game sounds") {
                Switch(checked = sound, onCheckedChange = c.settings::setSoundOn, colors = SwitchDefaults.colors(checkedTrackColor = Saffron))
            }
        }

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
            Box(Modifier.size(36.dp).clip(RoundedCornerShape(10.dp)).background(Bheja.colors.primarySoft), contentAlignment = Alignment.Center) {
                Icon(icon, null, tint = Saffron, modifier = Modifier.size(20.dp))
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
