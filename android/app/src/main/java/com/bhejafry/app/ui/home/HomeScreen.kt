package com.bhejafry.app.ui.home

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
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowForward
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Restaurant
import androidx.compose.material.icons.rounded.WorkspacePremium
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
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
import com.bhejafry.app.ui.components.IconBadge
import com.bhejafry.app.ui.components.InsightCard
import com.bhejafry.app.ui.components.LoadingState
import com.bhejafry.app.ui.components.OnResume
import com.bhejafry.app.ui.components.ProgressRing
import com.bhejafry.app.ui.components.SectionHeader
import com.bhejafry.app.ui.components.StreakChip
import com.bhejafry.app.ui.components.TierPill
import com.bhejafry.app.ui.components.WellbeingNote
import com.bhejafry.app.ui.nav.appViewModel
import com.bhejafry.app.ui.theme.Bheja
import com.bhejafry.app.ui.theme.Saffron
import com.bhejafry.app.ui.theme.saffronText
import com.bhejafry.app.ui.theme.SaffronStrong
import com.bhejafry.app.ui.theme.Coral
import com.bhejafry.app.ui.theme.Aubergine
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
            verticalArrangement = Arrangement.spacedBy(16.dp),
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
            // streak at risk: this week's freeze is used and nothing played yet today
            val streakNow = s.daily?.streak ?: s.user.streak
            if (s.user.streakFreeze.atRisk && streakNow > 0 && (s.daily?.done ?: 0) == 0) {
                item {
                    NoticeCard("⏳", "Your $streakNow-day streak needs you today", "This week's streak freeze is already used. One game keeps it alive.",
                        MaterialTheme.colorScheme.errorContainer, null, null)
                }
            }
            s.puzzle?.let { p ->
                item {
                    val r = p.result
                    NoticeCard("🧩", "Daily Puzzle #${p.number}: ${p.game.name}",
                        if (r != null) "You're ranked ${r.rank} of ${r.players} today. Everyone gets the same puzzle."
                        else "Same puzzle for everyone today${if (p.players > 0) ", ${p.players} played so far" else ""}. Free for all.",
                        Bheja.colors.mathSoft, if (r != null) "Leaderboard" else "Play puzzle", onPuzzle)
                }
            }
            if (s.review.isNotEmpty()) {
                item {
                    val (first, _) = s.review.first()
                    NoticeCard("🔁", "Time to revise",
                        "Things you missed before are due: " + s.review.joinToString { (g, n) -> "$n in ${g.name}" } + ". They come back when you play.",
                        Bheja.colors.focusSoft, "Revise in ${first.name}") { onPlay(first.id) }
                }
            }
            val dow = java.time.LocalDate.now().dayOfWeek
            if (dow == java.time.DayOfWeek.SUNDAY || dow == java.time.DayOfWeek.MONDAY) {
                item {
                    NoticeCard("📊", if (dow == java.time.DayOfWeek.SUNDAY) "Your weekly report is ready" else "Last week, plated up",
                        "Minutes trained, skill changes and your best game, as a card you can share.",
                        Bheja.colors.languageSoft, "See my week", onWeekly)
                }
            }
            item {
                NoticeCard("🙌", "Brain Exercises",
                    "Give your eyes a break: 30-second hand drills, done away from the screen. No scores, just practice.",
                    Bheja.colors.moveSoft, "Try one", onExercises)
            }
            item { ScoreHero(score = s.user.bhejaScore, tier = s.tier, premium = s.user.premium, bestStreak = s.user.bestStreak) }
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
            s.insight?.let { item { InsightCard(it) } }

            if (s.needsConnection) {
                item {
                    Surface(shape = MaterialTheme.shapes.large, color = MaterialTheme.colorScheme.surfaceVariant, modifier = Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(16.dp)) {
                            Text("Today's thali", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.ExtraBold)
                            Text(
                                "Connect once to get today's thali. Mind Kitchen still works offline.",
                                style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                    }
                }
            }

            s.daily?.let { d ->
                item { ThaliHeader(done = d.done, total = d.total) }
                items(d.games, key = { it.id }) { g -> DailyGameCard(g, onClick = { onPlay(g.id) }) }
            }

            item {
                if (s.user.premium) {
                    BuffetCard(
                        title = "Full buffet unlocked",
                        body = "Every game, every day. Khao jitna mann kare.",
                        cta = "Browse all games",
                        gold = true,
                        onClick = { onSeeAll(null) },
                    )
                } else {
                    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        Surface(
                            onClick = { onSeeAll(null) },
                            shape = MaterialTheme.shapes.large,
                            color = MaterialTheme.colorScheme.surface,
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                        ) {
                            Row(Modifier.fillMaxWidth().padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
                                Text("See all games", style = MaterialTheme.typography.titleMedium, modifier = Modifier.weight(1f))
                                Icon(Icons.Rounded.ArrowForward, null, tint = Saffron)
                            }
                        }
                        BuffetCard(
                            title = "Still hungry?",
                            body = "Get the full buffet: every game unlocked, any time.",
                            cta = "See Premium",
                            gold = false,
                            onClick = onPremium,
                        )
                    }
                }
            }

            if (s.mindGames.isNotEmpty()) {
                item {
                    SectionHeader(
                        "Mind Kitchen", subtitle = "Need a breather?",
                        action = { TextButton(onClick = { onSeeAll("MIND") }) { Text("All") } },
                    )
                }
                item {
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(12.dp), contentPadding = PaddingValues(end = 8.dp)) {
                        items(s.mindGames, key = { it.id }) { g -> MindCard(g) { onPlay(g.id) } }
                    }
                }
                item { WellbeingNote() }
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

@Composable
private fun ScoreHero(score: Int, tier: String?, premium: Boolean, bestStreak: Int) {
    Box(
        Modifier
            .fillMaxWidth()
            .clip(MaterialTheme.shapes.extraLarge)
            .background(Brush.linearGradient(listOf(Saffron, Coral)))
            .padding(20.dp),
    ) {
        Column {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text("BHEJA SCORE", style = MaterialTheme.typography.labelSmall, color = Aubergine.copy(alpha = 0.85f), modifier = Modifier.weight(1f))
                if (premium) {
                    Surface(shape = RoundedCornerShape(50), color = Bheja.colors.gold) {
                        Row(Modifier.padding(horizontal = 10.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Rounded.WorkspacePremium, null, tint = Color(0xFF3A2A00), modifier = Modifier.size(14.dp))
                            Spacer(Modifier.width(4.dp))
                            Text("Full buffet", style = MaterialTheme.typography.labelSmall, color = Color(0xFF3A2A00))
                        }
                    }
                }
            }
            Text("$score", style = MaterialTheme.typography.displayLarge, color = Aubergine)
            Row(verticalAlignment = Alignment.CenterVertically) {
                TierPill(tier, score, color = Aubergine)
                Spacer(Modifier.width(8.dp))
                if (bestStreak > 0) {
                    Text("Best streak: $bestStreak " + (if (bestStreak == 1) "day" else "days"), style = MaterialTheme.typography.bodySmall, color = Aubergine.copy(alpha = 0.9f))
                }
            }
        }
    }
}

@Composable
private fun ThaliHeader(done: Int, total: Int) {
    val safeTotal = total.coerceAtLeast(1)
    Row(verticalAlignment = Alignment.CenterVertically) {
        ProgressRing(progress = done / safeTotal.toFloat(), color = Saffron, size = 64.dp, stroke = 7.dp) {
            Text("$done/$total", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Black)
        }
        Spacer(Modifier.width(14.dp))
        Column {
            Text("Today's thali", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.ExtraBold)
            Text(
                when {
                    done >= total -> "Thali saaf! Workout done. See you tomorrow."
                    done == 0 -> "Your 5-minute brain workout is served."
                    else -> "${total - done} more to finish today's workout."
                },
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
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

@Composable
private fun BuffetCard(title: String, body: String, cta: String, gold: Boolean, onClick: () -> Unit) {
    val accent = if (gold) Bheja.colors.gold else Saffron
    Surface(
        onClick = onClick,
        shape = MaterialTheme.shapes.large,
        color = if (gold) Bheja.colors.goldSoft else MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.5.dp, accent.copy(alpha = 0.6f)),
    ) {
        Row(Modifier.fillMaxWidth().padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
            IconBadge(if (gold) Icons.Rounded.WorkspacePremium else Icons.Rounded.Restaurant, accent, accent.copy(alpha = 0.15f))
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Text(title, style = MaterialTheme.typography.titleMedium)
                Text(body, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            Text(cta, style = MaterialTheme.typography.labelLarge, color = if (gold) MaterialTheme.colorScheme.onSurface else saffronText())
        }
    }
}

@Composable
private fun MindCard(game: Game, onClick: () -> Unit) {
    val mind = Category.MIND
    Surface(
        onClick = onClick,
        shape = MaterialTheme.shapes.large,
        color = mind.soft,
        modifier = Modifier.width(200.dp),
    ) {
        Column(Modifier.padding(16.dp)) {
            GameThumb(game.id, mind.icon, mind.color, MaterialTheme.colorScheme.surface, size = 40.dp)
            Spacer(Modifier.height(10.dp))
            Text(game.name, style = MaterialTheme.typography.titleMedium, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(
                game.description, style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 2, overflow = TextOverflow.Ellipsis,
            )
        }
    }
}


@Composable
private fun NoticeCard(emoji: String, title: String, body: String, bg: androidx.compose.ui.graphics.Color, cta: String?, onClick: (() -> Unit)?) {
    Surface(shape = MaterialTheme.shapes.large, color = bg, modifier = Modifier.fillMaxWidth(), onClick = onClick ?: {}, enabled = onClick != null) {
        Row(Modifier.padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
            Text(emoji, style = MaterialTheme.typography.headlineMedium)
            androidx.compose.foundation.layout.Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Text(title, style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.onSurface)
                Text(body, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                if (cta != null) Text(cta + " →", style = MaterialTheme.typography.labelLarge, color = saffronText(), modifier = Modifier.padding(top = 6.dp))
            }
        }
    }
}
