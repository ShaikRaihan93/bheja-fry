package com.bhejafry.app.ui.games

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.bhejafry.app.data.Game
import com.bhejafry.app.ui.components.ErrorState
import com.bhejafry.app.ui.components.LoadingState
import com.bhejafry.app.ui.components.OnResume
import com.bhejafry.app.ui.nav.appViewModel
import com.bhejafry.app.ui.theme.Bheja

private val GLYPH = mapOf(
    "finger-taps" to "👌", "fist-point" to "✊", "thumb-point" to "👍",
    "index-pinky" to "🤙", "nose-ear" to "👃",
)

/** Brain Exercises tab: 30-second hand-coordination drills. No scores, no levels, free for everyone. */
@Composable
fun ExercisesScreen(onPlay: (String) -> Unit) {
    val vm = appViewModel { ExercisesViewModel(it.cache, it.sync) }
    val s by vm.state.collectAsStateWithLifecycle()
    OnResume { vm.load() }

    when {
        s.loading && s.games.isEmpty() -> LoadingState()
        s.error != null -> ErrorState(s.error.orEmpty(), onRetry = { vm.load() })
        else -> LazyVerticalGrid(
            columns = GridCells.Fixed(2),
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(start = 20.dp, end = 20.dp, top = 16.dp, bottom = 24.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            item(span = { GridItemSpan(2) }) {
                Column(Modifier.padding(bottom = 4.dp)) {
                    Text("Brain Exercises 🙌", style = MaterialTheme.typography.headlineLarge)
                    Text(
                        "Quick hand-coordination drills to do away from the screen. 30 seconds each. No scores, no levels, just practice.",
                        style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
            items(s.games, key = { it.id }) { g -> ExerciseCard(g) { onPlay(g.id) } }
            item(span = { GridItemSpan(2) }) {
                Surface(shape = MaterialTheme.shapes.large, color = Bheja.colors.moveSoft) {
                    Text(
                        "Follow the beat, and don't worry if your hands get mixed up; that's what makes it a workout. Stop if anything hurts.",
                        Modifier.padding(14.dp), style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
        }
    }
}

@Composable
private fun ExerciseCard(game: Game, onClick: () -> Unit) {
    val c = Bheja.colors.move
    Surface(onClick = onClick, shape = MaterialTheme.shapes.large, color = MaterialTheme.colorScheme.surface, shadowElevation = 2.dp) {
        Column {
            Box(
                Modifier.fillMaxWidth().height(96.dp)
                    .background(Brush.radialGradient(listOf(c.copy(alpha = 0.55f), c), radius = 420f)),
                contentAlignment = Alignment.Center,
            ) {
                Text(GLYPH[game.id] ?: "🙌", fontSize = 48.sp)
                if (game.playedToday) {
                    Surface(shape = MaterialTheme.shapes.small, color = MaterialTheme.colorScheme.surface,
                        modifier = Modifier.align(Alignment.TopEnd).padding(8.dp)) {
                        Text("✓ Done", Modifier.padding(horizontal = 8.dp, vertical = 2.dp), style = MaterialTheme.typography.labelSmall,
                            color = Bheja.colors.success, fontWeight = FontWeight.Bold)
                    }
                }
            }
            Column(Modifier.padding(12.dp)) {
                Text(game.name, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(game.description, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 3, minLines = 3, overflow = TextOverflow.Ellipsis)
            }
        }
    }
}
