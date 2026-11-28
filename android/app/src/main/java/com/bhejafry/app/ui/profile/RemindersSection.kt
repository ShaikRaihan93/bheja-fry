package com.bhejafry.app.ui.profile

import android.Manifest
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Divider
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import com.bhejafry.app.container
import com.bhejafry.app.data.Reminders
import com.bhejafry.app.data.RemindersUpdate
import com.bhejafry.app.reminders.ReminderLogic
import com.bhejafry.app.ui.theme.Bheja
import com.bhejafry.app.ui.theme.Saffron
import com.bhejafry.app.ui.theme.saffronText
import kotlinx.coroutines.launch
import java.time.LocalTime

private fun times(fromH: Int, toH: Int): List<String> =
    (fromH * 2..toH * 2).map { val m = (it * 30) % 1440; "%02d:%02d".format(m / 60, m % 60) }

private fun nice(t: String): String = runCatching {
    val lt = LocalTime.parse(t)
    "${(lt.hour + 11) % 12 + 1}:${"%02d".format(lt.minute)} ${if (lt.hour < 12) "am" else "pm"}"
}.getOrDefault(t)

/** Reminder settings (saved on the server) + Android notification permission. */
@Composable
fun RemindersSection(r: Reminders, offline: Boolean) {
    val c = LocalContext.current.container
    val scope = rememberCoroutineScope()
    var saving by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var allowed by remember { mutableStateOf(c.reminders.canNotify()) }
    val ask = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { allowed = it || c.reminders.canNotify() }
    val anyOn = r.daily || r.streak || r.weekly

    fun save(u: RemindersUpdate, turningOn: Boolean = false) {
        if (turningOn && !allowed && Build.VERSION.SDK_INT >= 33) ask.launch(Manifest.permission.POST_NOTIFICATIONS)
        saving = true; error = null
        scope.launch {
            c.repository.setReminders(u).onFailure { error = it.message }
            saving = false
        }
    }
    val enabled = !saving && !offline

    Surface(shape = MaterialTheme.shapes.large, color = MaterialTheme.colorScheme.surface, border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)) {
        Column {
            Row(Modifier.fillMaxWidth().padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(36.dp).clip(RoundedCornerShape(10.dp)).background(Bheja.colors.primarySoft), contentAlignment = Alignment.Center) {
                    Icon(Icons.Rounded.Notifications, null, tint = Saffron, modifier = Modifier.size(20.dp))
                }
                Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f)) {
                    Text("Reminders", style = MaterialTheme.typography.titleSmall)
                    Text(if (offline) "Changing reminders needs internet" else "Quiet, local notifications. Synced with the web app.",
                        style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
            if (anyOn && !allowed) {
                Row(Modifier.fillMaxWidth().background(Bheja.colors.primarySoft).padding(horizontal = 16.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text("Notifications are off for Bheja Fry.", style = MaterialTheme.typography.bodySmall, modifier = Modifier.weight(1f))
                    TextButton(onClick = {
                        if (Build.VERSION.SDK_INT >= 33) ask.launch(Manifest.permission.POST_NOTIFICATIONS)
                        else c.reminders.canNotify().also { allowed = it }
                    }) { Text("Allow", color = saffronText()) }
                }
            }
            Divider(color = MaterialTheme.colorScheme.outlineVariant)
            ToggleRow("Daily thali reminder", "“Today’s thali is ready”, if you haven’t played", r.daily, enabled) { save(RemindersUpdate(daily = it), it) }
            TimeRow("Remind me at", r.time, times(6, 22), enabled && r.daily) { save(RemindersUpdate(time = it)) }
            if (r.daily && ReminderLogic.inQuiet(ReminderLogic.parse(r.time, LocalTime.of(9, 0)), ReminderLogic.parse(r.quietStart, LocalTime.of(22, 0)), ReminderLogic.parse(r.quietEnd, LocalTime.of(8, 0)))) {
                Text("That’s inside quiet hours, so it will wait until ${nice(r.quietEnd)}.", style = MaterialTheme.typography.bodySmall,
                    color = saffronText(), modifier = Modifier.padding(horizontal = 16.dp, vertical = 4.dp))
            }
            ToggleRow("Streak nudges", "Evening heads-up when your streak is waiting", r.streak, enabled) { save(RemindersUpdate(streak = it), it) }
            ToggleRow("Weekly report", "Sunday evening, when your week is plated up", r.weekly, enabled) { save(RemindersUpdate(weekly = it), it) }
            TimeRow("Quiet hours from", r.quietStart, times(19, 26), enabled) { save(RemindersUpdate(quietStart = it)) }
            TimeRow("Quiet hours until", r.quietEnd, times(4, 11), enabled) { save(RemindersUpdate(quietEnd = it)) }
            Text("❄️ Streak freeze: one missed day a week never breaks your streak.", style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(16.dp))
            error?.let { Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(start = 16.dp, end = 16.dp, bottom = 12.dp)) }
        }
    }
}

@Composable
private fun ToggleRow(title: String, sub: String, checked: Boolean, enabled: Boolean, onChange: (Boolean) -> Unit) {
    Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.bodyLarge)
            Text(sub, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Switch(checked = checked, onCheckedChange = onChange, enabled = enabled, colors = SwitchDefaults.colors(checkedTrackColor = Saffron),
            modifier = Modifier.semantics { contentDescription = title })
    }
}

@Composable
private fun TimeRow(title: String, value: String, options: List<String>, enabled: Boolean, onPick: (String) -> Unit) {
    var open by remember { mutableStateOf(false) }
    Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(title, style = MaterialTheme.typography.bodyLarge, modifier = Modifier.weight(1f),
            color = if (enabled) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.onSurfaceVariant)
        Box {
            TextButton(onClick = { open = true }, enabled = enabled, modifier = Modifier.semantics { contentDescription = "$title ${nice(value)}" }) {
                Text(nice(value), color = if (enabled) saffronText() else MaterialTheme.colorScheme.onSurfaceVariant)
                Icon(Icons.Rounded.ExpandMore, null)
            }
            DropdownMenu(expanded = open, onDismissRequest = { open = false }) {
                (if (value in options) options else listOf(value) + options).forEach { t ->
                    DropdownMenuItem(text = { Text(nice(t)) }, onClick = { open = false; if (t != value) onPick(t) })
                }
            }
        }
    }
}
