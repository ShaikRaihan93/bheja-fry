package com.bhejafry.app.ui.auth

import androidx.compose.animation.animateColorAsState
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
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Bolt
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import com.bhejafry.app.data.Repository
import com.bhejafry.app.ui.theme.linkText
import com.bhejafry.app.data.Session
import com.bhejafry.app.ui.components.BigButton
import com.bhejafry.app.ui.components.Category
import com.bhejafry.app.ui.components.IconBadge
import com.bhejafry.app.ui.nav.appViewModel
import com.bhejafry.app.ui.theme.Bheja
import com.bhejafry.app.ui.theme.Signal
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class GoalsUiState(
    val selected: Set<String> = emptySet(),
    val adhdMode: Boolean = false,
    val saving: Boolean = false,
    val error: String? = null,
    val done: Boolean = false,
)

class GoalsViewModel(private val repo: Repository, session: Session) : ViewModel() {
    private val _state = MutableStateFlow(
        GoalsUiState(
            selected = session.user?.goals?.filter { g -> Category.scored.any { it.key == g } }?.toSet().orEmpty(),
            adhdMode = session.user?.adhdMode ?: false,
        )
    )
    val state = _state.asStateFlow()

    fun toggle(key: String) = _state.update {
        it.copy(selected = if (key in it.selected) it.selected - key else it.selected + key, error = null)
    }

    fun setAdhd(on: Boolean) = _state.update { it.copy(adhdMode = on) }

    fun save() {
        val s = _state.value
        if (s.selected.isEmpty() || s.saving) return
        _state.update { it.copy(saving = true, error = null) }
        viewModelScope.launch {
            val ordered = Category.scored.map { it.key }.filter { it in s.selected }
            repo.setGoals(ordered, s.adhdMode)
                .onSuccess { _state.update { it.copy(saving = false, done = true) } }
                .onFailure { e -> _state.update { it.copy(saving = false, error = e.message) } }
        }
    }
}

private val goalCopy = mapOf(
    "FOCUS" to "Stay locked in, ignore the noise",
    "MEMORY" to "Remember names, lists, where you kept the keys",
    "MATH" to "Faster hisaab, fewer calculator trips",
    "LANGUAGE" to "Quicker words, richer vocabulary",
    "EXECUTIVE" to "Plan ahead, switch gears, solve puzzles",
)

@Composable
fun GoalsScreen(editing: Boolean, onDone: () -> Unit, onBack: () -> Unit) {
    val vm = appViewModel { GoalsViewModel(it.repository, it.session) }
    val s by vm.state.collectAsStateWithLifecycle()
    LaunchedEffect(s.done) { if (s.done) onDone() }

    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) {
        Column(
            Modifier
                .weight(1f)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 16.dp),
        ) {
            if (editing) {
                IconButton(onClick = onBack) { Icon(Icons.Rounded.ArrowBack, "Back") }
            }
            Text(
                if (editing) "Your goals" else "What should we cook up?",
                style = MaterialTheme.typography.headlineLarge,
            )
            Spacer(Modifier.height(6.dp))
            Text(
                "Pick 1 to 5 skills. Your daily line will lean towards them.",
                style = MaterialTheme.typography.bodyLarge,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Spacer(Modifier.height(20.dp))

            val rows = Category.scored.chunked(2)
            rows.forEach { row ->
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    row.forEach { cat ->
                        GoalCard(
                            category = cat,
                            description = goalCopy[cat.key].orEmpty(),
                            selected = cat.key in s.selected,
                            onClick = { vm.toggle(cat.key) },
                            modifier = Modifier.weight(1f),
                        )
                    }
                    if (row.size == 1) Spacer(Modifier.weight(1f))
                }
                Spacer(Modifier.height(12.dp))
            }

            Spacer(Modifier.height(8.dp))
            Surface(
                shape = MaterialTheme.shapes.large,
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, if (s.adhdMode) Signal else MaterialTheme.colorScheme.outlineVariant),
                onClick = { vm.setAdhd(!s.adhdMode) },
            ) {
                Row(Modifier.padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
                    IconBadge(Icons.Rounded.Bolt, linkText(), Bheja.colors.primarySoft)
                    Spacer(Modifier.width(12.dp))
                    Column(Modifier.weight(1f)) {
                        Text("ADHD-friendly Focus mode", style = MaterialTheme.typography.titleMedium)
                        Text(
                            "Shorter sprints, more instant feedback, and picks weighted toward attention and working memory.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    Spacer(Modifier.width(8.dp))
                    Switch(
                        checked = s.adhdMode, onCheckedChange = vm::setAdhd,
                        colors = SwitchDefaults.colors(checkedTrackColor = Signal),
                    )
                }
            }
            if (s.error != null) {
                Spacer(Modifier.height(12.dp))
                Text(s.error.orEmpty(), color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodyMedium)
            }
        }
        Column(Modifier.padding(20.dp)) {
            BigButton(
                text = when {
                    s.selected.isEmpty() -> "Pick at least one"
                    editing -> "Save goals"
                    else -> "Start my journey (${s.selected.size})"
                },
                onClick = vm::save,
                enabled = s.selected.isNotEmpty(),
                loading = s.saving,
            )
        }
    }
}

@Composable
private fun GoalCard(category: Category, description: String, selected: Boolean, onClick: () -> Unit, modifier: Modifier) {
    val border by animateColorAsState(if (selected) category.color else MaterialTheme.colorScheme.outlineVariant, label = "b")
    val bg by animateColorAsState(if (selected) category.soft else MaterialTheme.colorScheme.surface, label = "bg")
    Card(
        onClick = onClick,
        modifier = modifier.heightIn(min = 160.dp),
        shape = MaterialTheme.shapes.large,
        colors = CardDefaults.cardColors(containerColor = bg),
        border = BorderStroke(if (selected) 2.dp else 1.dp, border),
    ) {
        Box(Modifier.fillMaxWidth().padding(16.dp)) {
            Column {
                IconBadge(category.icon, if (selected) MaterialTheme.colorScheme.surface else category.color, if (selected) category.color else category.soft, size = 52.dp)
                Spacer(Modifier.height(12.dp))
                Text(category.label, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.ExtraBold)
                Spacer(Modifier.height(2.dp))
                Text(description, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            if (selected) {
                Icon(
                    Icons.Rounded.CheckCircle, contentDescription = "Selected", tint = category.color,
                    modifier = Modifier.align(Alignment.TopEnd).size(24.dp).clip(CircleShape),
                )
            }
        }
    }
}
