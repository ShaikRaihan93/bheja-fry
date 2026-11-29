package com.bhejafry.app.ui.games

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.WorkspacePremium
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import com.bhejafry.app.data.Game
import com.bhejafry.app.data.CacheStore
import com.bhejafry.app.data.OfflineRules
import com.bhejafry.app.data.SyncManager
import com.bhejafry.app.ui.components.Category
import com.bhejafry.app.ui.components.ErrorState
import com.bhejafry.app.ui.components.GameThumb
import com.bhejafry.app.ui.components.IconBadge
import com.bhejafry.app.ui.components.LoadingState
import com.bhejafry.app.ui.components.OnResume
import com.bhejafry.app.ui.components.WellbeingNote
import com.bhejafry.app.ui.nav.appViewModel
import com.bhejafry.app.ui.theme.Bheja
import com.bhejafry.app.ui.theme.Saffron
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

data class GamesUiState(
    val loading: Boolean = true,
    val error: String? = null,
    val games: List<Game> = emptyList(),
    val filter: String? = null,
    val premium: Boolean = false,
)

/** Cache-first: lock state is computed locally with the same unlock rule as the server, so it works offline. */
class GamesViewModel(cache: CacheStore, private val sync: SyncManager, initialFilter: String?) : ViewModel() {
    private val filter = MutableStateFlow(initialFilter)

    val state: StateFlow<GamesUiState> = combine(cache.state, filter, sync.syncing, sync.lastError) { d, f, syncing, err ->
        val games = OfflineRules.gamesView(d).filter { it.category != "MOVE" }   // Brain Exercises have their own tab
        GamesUiState(
            loading = games.isEmpty() && syncing,
            error = if (games.isEmpty() && !syncing) (err ?: "Connect to the internet once to load your games.") else null,
            games = games,
            filter = f,
            premium = OfflineRules.isPremiumActive(d.user),
        )
    }.stateIn(viewModelScope, SharingStarted.Eagerly, GamesUiState(filter = initialFilter))

    fun setFilter(f: String?) { filter.value = f }

    fun load() { viewModelScope.launch { sync.sync() } }
}

/** Brain Exercises only (their own tab); always unlocked. */
class ExercisesViewModel(cache: CacheStore, private val sync: SyncManager) : ViewModel() {
    val state: StateFlow<GamesUiState> = combine(cache.state, sync.syncing, sync.lastError) { d, syncing, err ->
        val games = OfflineRules.gamesView(d).filter { it.category == "MOVE" }
        GamesUiState(
            loading = games.isEmpty() && syncing,
            error = if (games.isEmpty() && !syncing) (err ?: "Connect to the internet once to load the exercises.") else null,
            games = games,
        )
    }.stateIn(viewModelScope, SharingStarted.Eagerly, GamesUiState())

    fun load() { viewModelScope.launch { sync.sync() } }
}

@Composable
fun GamesScreen(initialCategory: String?, onPlay: (String) -> Unit, onPremium: () -> Unit) {
    val vm = appViewModel { GamesViewModel(it.cache, it.sync, initialCategory) }
    val s by vm.state.collectAsStateWithLifecycle()
    OnResume { vm.load() }

    Column(Modifier.fillMaxSize()) {
        Column(Modifier.padding(start = 20.dp, end = 20.dp, top = 16.dp)) {
            Text("Games", style = MaterialTheme.typography.headlineLarge)
            Text(
                "${s.games.count { it.category != "MIND" }} games in 5 categories, plus the Mind Kitchen",
                style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        LazyRow(
            contentPadding = PaddingValues(horizontal = 20.dp, vertical = 12.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            item { Chip("All", s.filter == null, Saffron) { vm.setFilter(null) } }
            items(Category.values().filter { it != Category.MOVE }) { cat ->
                Chip(cat.label, s.filter == cat.key, cat.color) { vm.setFilter(if (s.filter == cat.key) null else cat.key) }
            }
        }
        when {
            s.loading && s.games.isEmpty() -> LoadingState()
            s.error != null -> ErrorState(s.error.orEmpty(), onRetry = { vm.load() })
            else -> {
                val groups = Category.values().filter { it != Category.MOVE }
                    .filter { s.filter == null || it.key == s.filter }
                    .map { it to s.games.filter { g -> Category.of(g.category) == it } }
                    .filter { it.second.isNotEmpty() }
                LazyColumn(
                    contentPadding = PaddingValues(start = 20.dp, end = 20.dp, bottom = 24.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    if (!s.premium) {
                        item {
                            Surface(
                                onClick = onPremium,
                                shape = MaterialTheme.shapes.large,
                                color = Bheja.colors.goldSoft,
                                border = BorderStroke(1.dp, Bheja.colors.gold.copy(alpha = 0.5f)),
                            ) {
                                Row(Modifier.fillMaxWidth().padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                                    Icon(Icons.Rounded.WorkspacePremium, null, tint = Bheja.colors.gold)
                                    Spacer(Modifier.width(10.dp))
                                    Text(
                                        "Today's thali is on the house. The full buffet unlocks every game.",
                                        style = MaterialTheme.typography.bodyMedium, modifier = Modifier.weight(1f),
                                    )
                                    Icon(Icons.Rounded.ChevronRight, null)
                                }
                            }
                        }
                    }
                    if (groups.isEmpty()) {
                        item { Text("Nothing on this plate yet.", modifier = Modifier.padding(24.dp), color = MaterialTheme.colorScheme.onSurfaceVariant) }
                    }
                    groups.forEach { (cat, games) ->
                        item(key = "h-${cat.key}") { CategoryHeader(cat, games.size) }
                        if (cat == Category.MIND) item(key = "note") { WellbeingNote() }
                        items(games, key = { it.id }) { g ->
                            GameRow(g, onClick = { if (g.unlocked) onPlay(g.id) else onPremium() })
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun Chip(label: String, selected: Boolean, color: androidx.compose.ui.graphics.Color, onClick: () -> Unit) {
    FilterChip(
        selected = selected,
        onClick = onClick,
        label = { Text(label) },
        shape = RoundedCornerShape(50),
        colors = FilterChipDefaults.filterChipColors(
            selectedContainerColor = color,
            selectedLabelColor = androidx.compose.ui.graphics.Color.White,
            containerColor = MaterialTheme.colorScheme.surface,
        ),
    )
}

@Composable
private fun CategoryHeader(cat: Category, count: Int) {
    Row(Modifier.padding(top = 14.dp, bottom = 2.dp), verticalAlignment = Alignment.CenterVertically) {
        IconBadge(cat.icon, cat.color, cat.soft, size = 32.dp)
        Spacer(Modifier.width(10.dp))
        Column(Modifier.weight(1f)) {
            Text(cat.label, style = MaterialTheme.typography.titleLarge)
            Text(
                if (cat == Category.MIND) "Need a breather? Unscored and always free." else cat.tagline,
                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        Text("$count", style = MaterialTheme.typography.labelLarge, color = cat.color)
    }
}

@Composable
private fun GameRow(game: Game, onClick: () -> Unit) {
    val cat = Category.of(game.category)
    val locked = !game.unlocked
    Surface(
        onClick = onClick,
        shape = MaterialTheme.shapes.large,
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, if (game.todayPick) cat.color.copy(alpha = 0.6f) else MaterialTheme.colorScheme.outlineVariant),
    ) {
        Row(Modifier.fillMaxWidth().padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
            GameThumb(game.id, cat.icon, cat.color, cat.soft, size = 48.dp, modifier = Modifier.alpha(if (locked) 0.55f else 1f))
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(game.name, style = MaterialTheme.typography.titleMedium, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f, fill = false))
                    if (game.todayPick) {
                        Spacer(Modifier.width(6.dp))
                        Tag("Today's thali", cat.color)
                    }
                }
                Text(
                    game.description, style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 2, overflow = TextOverflow.Ellipsis,
                )
                if (!game.unscored) {
                    Spacer(Modifier.height(4.dp))
                    Text(
                        "Level ${game.level}" + (game.best?.let { "  ·  Best $it" } ?: "") + (if (game.playedToday) "  ·  Played today" else ""),
                        style = MaterialTheme.typography.labelMedium, color = cat.color,
                    )
                }
            }
            Spacer(Modifier.width(8.dp))
            if (locked) {
                Icon(Icons.Rounded.Lock, contentDescription = "Locked: Premium", tint = Bheja.colors.gold, modifier = Modifier.size(22.dp))
            } else {
                Icon(Icons.Rounded.ChevronRight, contentDescription = null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
}

@Composable
private fun Tag(text: String, color: androidx.compose.ui.graphics.Color) {
    Surface(shape = RoundedCornerShape(50), color = color.copy(alpha = 0.14f)) {
        Text(text, Modifier.padding(horizontal = 8.dp, vertical = 2.dp), style = MaterialTheme.typography.labelSmall, color = color, maxLines = 1)
    }
}
