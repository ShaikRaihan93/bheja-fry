package com.bhejafry.app.ui.stats

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.EmojiEvents
import androidx.compose.material.icons.rounded.LocalFireDepartment
import androidx.compose.material.icons.rounded.SportsEsports
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import com.bhejafry.app.data.CacheStore
import com.bhejafry.app.ui.theme.Ink
import com.bhejafry.app.data.SyncManager
import com.bhejafry.app.data.Skills
import com.bhejafry.app.data.Stats
import com.bhejafry.app.data.Tiers
import com.bhejafry.app.ui.components.Category
import com.bhejafry.app.ui.components.ErrorState
import com.bhejafry.app.ui.components.GameThumb
import com.bhejafry.app.ui.components.IconBadge
import com.bhejafry.app.ui.components.InsightCard
import com.bhejafry.app.ui.components.LoadingState
import com.bhejafry.app.ui.components.OnResume
import com.bhejafry.app.ui.components.TierPill
import com.bhejafry.app.ui.nav.appViewModel
import com.bhejafry.app.ui.theme.Bheja
import com.bhejafry.app.ui.theme.Signal
import com.bhejafry.app.ui.theme.linkText
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

data class StatsUiState(
    val loading: Boolean = true,
    val error: String? = null,
    val stats: Stats? = null,
    val updatedAt: Long = 0,
    val offline: Boolean = false,
)

/** Cache-first: shows the last server copy of /api/stats (with an "offline, last updated" hint). */
class StatsViewModel(cache: CacheStore, private val sync: SyncManager, offline: StateFlow<Boolean>) : ViewModel() {
    val state: StateFlow<StatsUiState> = combine(cache.state, sync.syncing, sync.lastError, offline) { d, syncing, err, off ->
        StatsUiState(
            loading = d.stats == null && syncing,
            error = if (d.stats == null && !syncing) (err ?: "Connect to the internet once to load your stats.") else null,
            stats = d.stats,
            updatedAt = d.statsUpdatedAt,
            offline = off,
        )
    }.stateIn(viewModelScope, SharingStarted.Eagerly, StatsUiState())

    fun load() { viewModelScope.launch { sync.sync() } }
}

@Composable
private fun skillColor(skill: String): Color = when (skill) {
    "ATTENTION" -> Bheja.colors.focus
    "WORKING_MEMORY" -> Bheja.colors.memory
    "SPEED" -> linkText()
    "FLEXIBILITY" -> Bheja.colors.executive
    "PROBLEM_SOLVING" -> Bheja.colors.math
    "VERBAL" -> Bheja.colors.language
    else -> linkText()
}

@Composable
fun StatsScreen(onWeekly: () -> Unit = {}) {
    val vm = appViewModel { StatsViewModel(it.cache, it.sync, it.offline) }
    val s by vm.state.collectAsStateWithLifecycle()
    OnResume { vm.load() }
    val st = s.stats

    when {
        s.loading && st == null -> LoadingState(text = "Counting your neurons...")
        st == null -> ErrorState(s.error ?: "No stats yet.", onRetry = { vm.load() })
        else -> StatsContent(st, if (s.offline && s.updatedAt > 0) s.updatedAt else null, onWeekly)
    }
}

@Composable
private fun StatsContent(st: Stats, offlineUpdatedAt: Long?, onWeekly: () -> Unit) {
    var showCategories by rememberSaveable { mutableStateOf(false) }
    LazyColumn(
        contentPadding = PaddingValues(horizontal = 20.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        item {
            Column {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("Your stats", style = MaterialTheme.typography.headlineLarge, modifier = Modifier.weight(1f))
                    androidx.compose.material3.OutlinedButton(onClick = onWeekly) { Text("Weekly report") }
                }
                if (offlineUpdatedAt != null) {
                    Text(
                        "Offline, last updated " + android.text.format.DateUtils.getRelativeTimeSpanString(offlineUpdatedAt),
                        style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
        }

        item {
            Card {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text("BHEJA SCORE", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text("${st.bhejaScore}", style = MaterialTheme.typography.displayMedium, color = linkText())
                    }
                    TierPill(st.tier, st.bhejaScore)
                }
                Spacer(Modifier.height(12.dp))
                TierLadder(st.tier ?: Tiers.forScore(st.bhejaScore))
            }
        }

        item {
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                StatTile(Icons.Rounded.LocalFireDepartment, linkText(), "${st.streak}", if (st.streakFreeze.usedThisWeek) "Streak · ❄️ used" else "Streak · ❄️ ready", Modifier.weight(1f))
                StatTile(Icons.Rounded.EmojiEvents, Bheja.colors.gold, "${st.bestStreak}", "Best streak", Modifier.weight(1f))
                StatTile(Icons.Rounded.SportsEsports, Bheja.colors.math, "${st.totalPlays}", "Games played", Modifier.weight(1f))
            }
        }

        if (st.insights.isNotEmpty()) {
            items(st.insights) { InsightCard(it) }
        }

        item {
            Card {
                Text("Bheja Map", style = MaterialTheme.typography.headlineSmall)
                Text(
                    "Your six core skills. Each ring is a tier: Kaccha, Tadka, Crispy, Masaledar, Bheja Master.",
                    style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                Spacer(Modifier.height(12.dp))
                Row(Modifier.fillMaxWidth()) {
                    SegmentedToggle("Skills", selected = !showCategories, Modifier.weight(1f)) { showCategories = false }
                    SegmentedToggle("Categories", selected = showCategories, Modifier.weight(1f)) { showCategories = true }
                }
                Spacer(Modifier.height(12.dp))
                if (!showCategories) {
                    val bySkill = st.skills.associateBy { it.skill }
                    val ordered = Skills.order.map { key ->
                        val sk = bySkill[key]
                        val score = sk?.score ?: 0
                        RadarAxis(
                            label = sk?.label?.ifBlank { null } ?: Skills.label(key),
                            tier = sk?.tier ?: Tiers.forScore(score),
                            score = score,
                            color = skillColor(key),
                        )
                    } + st.skills.filter { it.skill !in Skills.order }.map {
                        RadarAxis(it.label.ifBlank { Skills.label(it.skill) }, it.tier ?: Tiers.forScore(it.score), it.score, skillColor(it.skill))
                    }
                    RadarChart(ordered, linkText(), Modifier.fillMaxWidth())
                } else {
                    Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                        val cats = st.categories.ifEmpty { Category.scored.map { com.bhejafry.app.data.CategoryScore(it.key) } }
                        cats.forEach { c -> CategoryBar(Category.of(c.category), c.score, c.tier, c.plays) }
                    }
                }
            }
        }

        item {
            Card {
                Text("Last 30 days", style = MaterialTheme.typography.headlineSmall)
                Text("Bheja Score trend", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Spacer(Modifier.height(12.dp))
                if (st.history.isEmpty()) {
                    Text("Play a few games and your graph will start sizzling here.", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                } else {
                    LineChart(st.history, linkText())
                }
            }
        }

        if (st.games.isNotEmpty()) {
            item { Text("Per game", style = MaterialTheme.typography.headlineSmall) }
            items(st.games.sortedByDescending { it.plays }, key = { it.id }) { g ->
                val cat = Category.of(g.category)
                Surface(shape = MaterialTheme.shapes.large, color = MaterialTheme.colorScheme.surface, border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)) {
                    Row(Modifier.fillMaxWidth().padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                        GameThumb(g.id, cat.icon, cat.color, cat.soft, size = 40.dp)
                        Spacer(Modifier.width(12.dp))
                        Column(Modifier.weight(1f)) {
                            Text(g.name, style = MaterialTheme.typography.titleSmall, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text("${g.plays} plays  ·  Level ${g.level}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        Column(horizontalAlignment = Alignment.End) {
                            Text(g.best?.toString() ?: "–", style = MaterialTheme.typography.titleMedium, color = cat.color, fontWeight = FontWeight.Black)
                            Text("best", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                }
            }
        }
        item { Spacer(Modifier.height(8.dp)) }
    }
}

@Composable
private fun Card(content: @Composable () -> Unit) {
    Surface(
        shape = MaterialTheme.shapes.extraLarge,
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(Modifier.padding(18.dp)) { content() }
    }
}

@Composable
private fun SegmentedToggle(label: String, selected: Boolean, modifier: Modifier, onClick: () -> Unit) {
    Surface(
        onClick = onClick,
        modifier = modifier.height(40.dp).padding(horizontal = 3.dp),
        shape = RoundedCornerShape(6.dp),
        color = if (selected) Signal else MaterialTheme.colorScheme.surfaceVariant,
    ) {
        Box(contentAlignment = Alignment.Center) {
            Text(label, style = MaterialTheme.typography.labelLarge, color = if (selected) Ink else MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

@Composable
private fun TierLadder(current: String) {
    val idx = Tiers.all.indexOf(current).coerceAtLeast(0)
    Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
        Tiers.all.forEachIndexed { i, t ->
            Column(Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally) {
                Box(
                    Modifier
                        .fillMaxWidth()
                        .height(6.dp)
                        .clip(RoundedCornerShape(6.dp))
                        .background(if (i <= idx) Signal.copy(alpha = 0.35f + 0.65f * (i + 1) / Tiers.all.size) else MaterialTheme.colorScheme.surfaceVariant),
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    t, style = MaterialTheme.typography.labelSmall, maxLines = 1, overflow = TextOverflow.Ellipsis,
                    color = if (i == idx) linkText() else MaterialTheme.colorScheme.onSurfaceVariant,
                    fontWeight = if (i == idx) FontWeight.Black else FontWeight.Medium,
                )
            }
        }
    }
}

@Composable
private fun StatTile(icon: ImageVector, color: Color, value: String, label: String, modifier: Modifier) {
    Surface(
        modifier = modifier,
        shape = MaterialTheme.shapes.large,
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
    ) {
        Column(Modifier.padding(12.dp)) {
            Icon(icon, null, tint = color)
            Spacer(Modifier.height(6.dp))
            Text(value, style = MaterialTheme.typography.headlineMedium)
            Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1)
        }
    }
}

@Composable
private fun CategoryBar(cat: Category, score: Int, tier: String?, plays: Int) {
    val frac by animateFloatAsState((score / 1000f).coerceIn(0f, 1f), tween(800), label = "bar")
    Column {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconBadge(cat.icon, cat.color, cat.soft, size = 28.dp)
            Spacer(Modifier.width(8.dp))
            Text(cat.label, style = MaterialTheme.typography.titleSmall, modifier = Modifier.weight(1f))
            TierPill(tier, score, color = cat.color)
            Spacer(Modifier.width(8.dp))
            Text("$score", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Black)
        }
        Spacer(Modifier.height(6.dp))
        Box(
            Modifier
                .fillMaxWidth()
                .height(10.dp)
                .clip(RoundedCornerShape(6.dp))
                .background(cat.soft),
        ) {
            Box(
                Modifier
                    .fillMaxHeight()
                    .fillMaxWidth(frac)
                    .clip(RoundedCornerShape(6.dp))
                    .background(cat.color),
            )
        }
        if (plays > 0) {
            Text("$plays plays", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(top = 2.dp))
        }
    }
}
