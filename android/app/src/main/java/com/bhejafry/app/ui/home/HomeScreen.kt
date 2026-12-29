package com.bhejafry.app.ui.home

import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Card
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.bhejafry.app.data.Game
import com.bhejafry.app.ui.components.Category
import com.bhejafry.app.ui.components.ErrorState
import com.bhejafry.app.ui.components.GameThumb
import com.bhejafry.app.ui.components.LoadingState
import com.bhejafry.app.ui.components.OnResume
import com.bhejafry.app.ui.components.SectionHeader
import com.bhejafry.app.ui.components.StreakChip
import com.bhejafry.app.ui.nav.appViewModel
import com.bhejafry.app.ui.theme.Bheja
import com.bhejafry.app.ui.theme.Saffron
import com.bhejafry.app.ui.theme.saffronText
import com.bhejafry.app.ui.theme.Coral
import com.bhejafry.app.ui.theme.Aubergine
import com.bhejafry.app.ui.components.BigButton
import com.bhejafry.app.ui.components.ListTile
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import java.util.Calendar

@Composable
fun HomeScreen(onPlay: (String) -> Unit, onPremium: () -> Unit, onSeeAll: (String?) -> Unit, onWeekly: () -> Unit = {}, onPuzzle: () -> Unit = {}, onExercises: () -> Unit = {}) {
    val vm = appViewModel { HomeViewModel(it.cache, it.session, it.sync, it.repository) }
    val s by vm.state.collectAsStateWithLifecycle()
    OnResume { vm.load() }

    when {
        s.loading -> LoadingState()
        s.error != null -> ErrorState(s.error.orEmpty(), onRetry = { vm.load() })
        else -> LazyColumn(
            contentPadding = PaddingValues(horizontal = 20.dp, vertical = 16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            item {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(greeting(), style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text(
                            s.user.name.substringBefore(' ').ifBlank { "Dost" },
                            style = MaterialTheme.typography.headlineLarge,
                            maxLines = 1, overflow = TextOverflow.Ellipsis,
                        )
                    }
                    StreakChip(s.daily?.streak ?: s.user.streak, frozen = s.user.streakFreeze.usedThisWeek)
                }
            }
            val d = s.daily
            val next = d?.games?.firstOrNull { !it.playedToday }
            val streakNow = d?.streak ?: s.user.streak
            item {
                TodayHero(
                    line = when {
                        d == null -> "Connect once to get today's games."
                        d.done >= d.total -> "All done for today. Fresh games arrive tomorrow."
                        s.user.streakFreeze.atRisk && streakNow > 0 && d.done == 0 -> "Your $streakNow-day streak needs you today. One game keeps it alive."
                        d.done > 0 -> "${d.total - d.done} more to finish today's thali."
                        else -> "Three games, about five minutes."
                    },
                    done = d?.done ?: 0, total = d?.total ?: 3,
                    score = s.user.bhejaScore, tier = s.tier,
                    cta = next?.let { "Play ${it.name}" }, onPlay = { next?.let { onPlay(it.id) } },
                )
            }
            s.syncNotice?.let { n ->
                item {
                    Surface(shape = MaterialTheme.shapes.medium, color = MaterialTheme.colorScheme.errorContainer, modifier = Modifier.fillMaxWidth()) {
                        Row(Modifier.padding(start = 14.dp), verticalAlignment = Alignment.CenterVertically) {
                            Text(n, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onErrorContainer, modifier = Modifier.weight(1f))
                            TextButton(onClick = vm::dismissNotice) { Text("OK") }
                        }
                    }
                }
            }
            s.daily?.let { day ->
                item { SectionHeader("Today's thali") }
                items(day.games, key = { it.id }) { g -> DailyGameCard(g, onClick = { onPlay(g.id) }) }
            }

            item { SectionHeader("A little extra") }
            item {
                Surface(shape = MaterialTheme.shapes.large, color = MaterialTheme.colorScheme.surface, border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)) {
                    Column(Modifier.padding(vertical = 4.dp)) {
                        s.puzzle?.let { p ->
                            ListTile("🧩", Bheja.colors.mathSoft, "Daily puzzle", p.result?.let { "You're ranked ${it.rank} of ${it.players}" } ?: p.game.name, onPuzzle)
                        }
                        s.review.firstOrNull()?.let { (g, n) ->
                            ListTile("🔁", Bheja.colors.focusSoft, "Time to revise", "$n to revisit in ${g.name}") { onPlay(g.id) }
                        }
                        val dow = java.time.LocalDate.now().dayOfWeek
                        if (dow == java.time.DayOfWeek.SUNDAY || dow == java.time.DayOfWeek.MONDAY) {
                            ListTile("📊", Bheja.colors.languageSoft, "Weekly report", if (dow == java.time.DayOfWeek.SUNDAY) "Your week is ready" else "See how last week went", onWeekly)
                        }
                        ListTile("🙌", Bheja.colors.moveSoft, "Brain exercises", "30 seconds, hands only", onExercises)
                        ListTile("🌿", Bheja.colors.mindSoft, "Mind Kitchen", "Calm tools, always free") { onSeeAll("MIND") }
                    }
                }
            }
            if (!s.user.premium) {
                item {
                    TextButton(onClick = onPremium, modifier = Modifier.fillMaxWidth()) { Text("👑  Unlock all 35 games", color = saffronText(), fontWeight = FontWeight.Bold) }
                }
            }
            item { Spacer(Modifier.height(8.dp)) }
        }
    }
}

private fun greeting(): String = when (Calendar.getInstance().get(Calendar.HOUR_OF_DAY)) {
    in 4..11 -> "Suprabhat,"
    in 12..16 -> "Namaste,"
    in 17..21 -> "Shubh sandhya,"
    else -> "Late-night bheja session,"
}

/** One greeting line, one button, one score. */
@Composable
private fun TodayHero(line: String, done: Int, total: Int, score: Int, tier: String?, cta: String?, onPlay: () -> Unit) {
    Column(
        Modifier.fillMaxWidth().clip(MaterialTheme.shapes.extraLarge).background(Brush.linearGradient(listOf(Saffron, Coral))).padding(20.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text("$score", style = MaterialTheme.typography.displayLarge, color = Aubergine)
            Spacer(Modifier.width(12.dp))
            Column {
                Text("Bheja Score", style = MaterialTheme.typography.bodyMedium, color = Aubergine)
                Text(tier ?: com.bhejafry.app.data.Tiers.forScore(score), style = MaterialTheme.typography.titleMedium, color = Aubergine)
            }
        }
        Spacer(Modifier.height(8.dp))
        Text(line, style = MaterialTheme.typography.bodyLarge, color = Aubergine)
        Spacer(Modifier.height(14.dp))
        Row(Modifier.semantics(mergeDescendants = true) { contentDescription = "$done of $total played today" }, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            repeat(total) { i ->
                Box(Modifier.weight(1f).height(8.dp).clip(CircleShape).background(if (i < done) Aubergine else Color.White.copy(alpha = 0.45f)))
            }
        }
        if (cta != null) {
            Spacer(Modifier.height(16.dp))
            BigButton(cta, onClick = onPlay, container = Aubergine, content = Color.White)
        }
    }
}

@Composable
private fun DailyGameCard(game: Game, onClick: () -> Unit) {
    val cat = Category.of(game.category)
    Card(
        onClick = onClick,
        shape = MaterialTheme.shapes.extraLarge,
        colors = CardDefaults.cardColors(containerColor = Color.Transparent),
    ) {
        Box(
            Modifier
                .fillMaxWidth()
                .background(Brush.linearGradient(listOf(cat.color, cat.color.copy(alpha = 0.78f))))
                .padding(18.dp),
        ) {
            // decorative disc
            Box(
                Modifier
                    .align(Alignment.TopEnd)
                    .size(96.dp)
                    .padding(start = 24.dp, bottom = 24.dp)
                    .clip(CircleShape)
                    .background(Color.White.copy(alpha = 0.10f)),
            )
            Row(verticalAlignment = Alignment.CenterVertically) {
                GameThumb(game.id, cat.icon, cat.color, Color.White, size = 60.dp)
                Spacer(Modifier.width(14.dp))
                Column(Modifier.weight(1f)) {
                    Text(cat.label.uppercase(), style = MaterialTheme.typography.labelSmall, color = Color.White.copy(alpha = 0.85f))
                    Text(game.name, style = MaterialTheme.typography.titleLarge, color = Color.White, fontWeight = FontWeight.ExtraBold)
                    Text(
                        game.description.ifBlank { game.skills.firstOrNull().orEmpty() },
                        style = MaterialTheme.typography.bodySmall, color = Color.White.copy(alpha = 0.9f),
                        maxLines = 2, overflow = TextOverflow.Ellipsis,
                    )
                    Spacer(Modifier.height(6.dp))
                    Text("Level ${game.level}" + (game.best?.let { "  ·  Best $it" } ?: ""), style = MaterialTheme.typography.labelMedium, color = Color.White)
                }
                Spacer(Modifier.width(10.dp))
                if (game.playedToday) {
                    Surface(shape = RoundedCornerShape(50), color = Color.White) {
                        Row(Modifier.padding(horizontal = 10.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Rounded.Check, null, tint = Bheja.colors.success, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(4.dp))
                            Text("Played", style = MaterialTheme.typography.labelMedium, color = Bheja.colors.success)
                        }
                    }
                } else {
                    Box(Modifier.size(48.dp).clip(CircleShape).background(Color.White), contentAlignment = Alignment.Center) {
                        Icon(Icons.Rounded.PlayArrow, "Play", tint = cat.color, modifier = Modifier.size(28.dp))
                    }
                }
            }
        }
    }
}
