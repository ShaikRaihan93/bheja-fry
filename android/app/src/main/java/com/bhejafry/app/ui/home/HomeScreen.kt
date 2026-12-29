package com.bhejafry.app.ui.home

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.material3.Divider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.bhejafry.app.R
import com.bhejafry.app.data.Daily
import com.bhejafry.app.data.Game
import com.bhejafry.app.data.Tiers
import com.bhejafry.app.ui.components.BigButton
import com.bhejafry.app.ui.components.Category
import com.bhejafry.app.ui.components.ErrorState
import com.bhejafry.app.ui.components.GameThumb
import com.bhejafry.app.ui.components.LedText
import com.bhejafry.app.ui.components.LoadingState
import com.bhejafry.app.ui.components.OnResume
import com.bhejafry.app.ui.components.SectionHeader
import com.bhejafry.app.ui.components.WellbeingNote
import com.bhejafry.app.ui.components.engine
import com.bhejafry.app.ui.components.track
import com.bhejafry.app.ui.nav.appViewModel
import com.bhejafry.app.ui.theme.Board
import com.bhejafry.app.ui.theme.CoachBlue
import com.bhejafry.app.ui.theme.Ink
import com.bhejafry.app.ui.theme.Led
import com.bhejafry.app.ui.theme.Signal
import com.bhejafry.app.ui.theme.TicketInk
import com.bhejafry.app.ui.theme.TicketPaper
import com.bhejafry.app.ui.theme.linkText

@Composable
fun HomeScreen(onPlay: (String) -> Unit, onPremium: () -> Unit, onSeeAll: (String?) -> Unit, onWeekly: () -> Unit = {}, onPuzzle: () -> Unit = {}, onExercises: () -> Unit = {}) {
    val vm = appViewModel { HomeViewModel(it.cache, it.session, it.sync, it.repository) }
    val s by vm.state.collectAsStateWithLifecycle()
    OnResume { vm.load() }

    when {
        s.loading -> LoadingState()
        s.error != null -> ErrorState(s.error.orEmpty(), onRetry = { vm.load() })
        else -> LazyColumn(
            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 16.dp),
        ) {
            s.daily?.let { d ->
                val next = d.games.indexOfFirst { !it.playedToday }
                item { DeparturesBoard(d, next, onPlay) }
                item {
                    Text(if (s.user.adhdMode) "Today's quick line" else "Today's line", Modifier.padding(top = 24.dp, bottom = 12.dp), style = MaterialTheme.typography.headlineMedium)
                }
                itemsIndexed(d.games, key = { _, g -> g.id }) { i, g ->
                    Stop(g, i + 1, first = i == 0, boarding = i == next, onClick = { onPlay(g.id) })
                }
                item { Terminus(arrived = next < 0) }
            }
            if (s.needsConnection) {
                item {
                    Column(Modifier.fillMaxWidth().background(Board, MaterialTheme.shapes.large).padding(18.dp)) {
                        LedText("No signal", MaterialTheme.typography.headlineMedium)
                        Text("Connect once to get today's line. Mind Kitchen still works offline.", style = MaterialTheme.typography.bodyMedium, color = Color(0xFFC4CAC6))
                    }
                }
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
            item { SeasonTicket(s) }
            item { Text("Your attention, please", Modifier.padding(top = 28.dp, bottom = 8.dp), style = MaterialTheme.typography.headlineMedium) }
            // streak at risk: this week's freeze is used and nothing played yet today
            val streakNow = s.daily?.streak ?: s.user.streak
            if (s.user.streakFreeze.atRisk && streakNow > 0 && (s.daily?.done ?: 0) == 0) {
                item {
                    Notice("Your $streakNow-day streak needs you today", "This week's streak freeze is already used. One game keeps it alive.", urgent = true)
                }
            }
            s.puzzle?.let { p ->
                item {
                    val r = p.result
                    Notice("Daily Puzzle #${p.number}: ${p.game.name}",
                        if (r != null) "You're ranked ${r.rank} of ${r.players} today. Everyone gets the same puzzle."
                        else "Same puzzle for everyone today${if (p.players > 0) ", ${p.players} played so far" else ""}. Free for all.",
                        if (r != null) "Leaderboard" else "Play puzzle", onPuzzle)
                }
            }
            if (s.review.isNotEmpty()) {
                item {
                    val (first, _) = s.review.first()
                    Notice("Time to revise",
                        "Things you missed before are due: " + s.review.joinToString { (g, n) -> "$n in ${g.name}" } + ". They come back when you play.",
                        "Revise", onClick = { onPlay(first.id) })
                }
            }
            val dow = java.time.LocalDate.now().dayOfWeek
            if (dow == java.time.DayOfWeek.SUNDAY || dow == java.time.DayOfWeek.MONDAY) {
                item {
                    Notice(if (dow == java.time.DayOfWeek.SUNDAY) "Your weekly report is ready" else "Last week's journey",
                        "Minutes trained, skill changes and your best game, as a card you can share.", "See my week", onWeekly)
                }
            }
            item {
                Notice("Brain Exercises", "Give your eyes a break: 30-second hand drills, done away from the screen. No scores, just practice.", "Try one", onExercises)
            }
            if (!s.user.premium) {
                item {
                    Column(Modifier.padding(top = 24.dp).fillMaxWidth().background(CoachBlue, MaterialTheme.shapes.large).padding(20.dp)) {
                        Text("Travel first class", style = MaterialTheme.typography.headlineMedium, color = Color.White)
                        Text("Premium opens every game, every day, with no waiting for tomorrow's line.", Modifier.padding(top = 4.dp, bottom = 14.dp), style = MaterialTheme.typography.bodyLarge, color = Color.White)
                        BigButton("Go Premium", onPremium)
                    }
                }
            }
            if (s.mindGames.isNotEmpty()) {
                item {
                    Spacer(Modifier.height(28.dp))
                    SectionHeader("Waiting room", subtitle = "Calm tools from the Mind Kitchen, always free",
                        action = { TextButton(onClick = { onSeeAll("MIND") }) { Text("See all", color = linkText()) } })
                }
                items(s.mindGames, key = { it.id }) { g -> MindRow(g) { onPlay(g.id) } }
                item { Spacer(Modifier.height(16.dp)); WellbeingNote() }
            }
        }
    }
}

private fun headline(d: Daily): String {
    val left = d.total - d.done
    return when {
        left <= 0 -> "Arrived. See you tomorrow!"
        d.done > 0 -> if (left == 1) "Last stop coming up" else "$left stops to go"
        d.streak > 0 -> "Day ${d.streak + 1} starts here"
        else -> "Your train is ready"
    }
}

@Composable
private fun DeparturesBoard(d: Daily, next: Int, onPlay: (String) -> Unit) {
    Column(Modifier.fillMaxWidth().background(Board, MaterialTheme.shapes.large).border(4.dp, Color(0xFF2A2E2C), MaterialTheme.shapes.large).padding(horizontal = 18.dp, vertical = 14.dp)) {
        LedText(headline(d), MaterialTheme.typography.headlineMedium, Modifier.padding(bottom = 10.dp), maxLines = 2)
        d.games.forEachIndexed { i, g ->
            Divider(color = Color(0xFF2A2E2C))
            val color = if (g.playedToday) Color(0xFF6FD694) else Led
            val led = MaterialTheme.typography.bodyLarge.copy(fontSize = 17.sp)
            Row(Modifier.fillMaxWidth().clickable { onPlay(g.id) }.padding(vertical = 12.dp)) {
                LedText("${i + 1}", led, Modifier.width(26.dp), color)
                LedText(g.name, led, Modifier.weight(1f), color)
                LedText(if (g.playedToday) "Done" else if (i == next) "Boarding" else "On time", led, color = if (i == next) Color.White else color)
            }
        }
    }
}

private val RAIL_X = 24.dp

/** One stop on today's line: the track on the left, the game on a card beside it. */
@Composable
private fun Stop(game: Game, n: Int, first: Boolean, boarding: Boolean, onClick: () -> Unit) {
    val cat = Category.of(game.category)
    val rail = MaterialTheme.colorScheme.onBackground
    val sleeper = rail.copy(alpha = 0.32f)
    val face = if (game.playedToday) Color(0xFF0F7A41) else MaterialTheme.colorScheme.surface
    Box(
        Modifier.fillMaxWidth().drawBehind {
            val x = RAIL_X.toPx()
            track(x, if (first) 40.dp.toPx() else 0f, size.height, rail, sleeper)
            if (boarding) engine(x, 14.dp.toPx())
            else { drawCircle(rail, 18.dp.toPx(), Offset(x, 40.dp.toPx())); drawCircle(face, 14.5.dp.toPx(), Offset(x, 40.dp.toPx())) }
        }.padding(bottom = 14.dp),
    ) {
        if (!boarding) Box(Modifier.padding(start = RAIL_X - 18.dp, top = 22.dp).size(36.dp), contentAlignment = Alignment.Center) {
            Text(if (game.playedToday) "✓" else "$n", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.ExtraBold, color = if (game.playedToday) Color.White else MaterialTheme.colorScheme.onSurface)
        }
        Surface(onClick = onClick, shape = MaterialTheme.shapes.large, color = MaterialTheme.colorScheme.surface, modifier = Modifier.padding(start = 56.dp).fillMaxWidth()) {
            Column(Modifier.padding(12.dp)) {
                Row {
                    GameThumb(game.id, cat.icon, cat.color, cat.soft, size = 84.dp, modifier = Modifier.alpha(if (game.playedToday) 0.5f else 1f))
                    Spacer(Modifier.width(12.dp))
                    Column(Modifier.weight(1f)) {
                        Text(cat.label, style = MaterialTheme.typography.titleSmall, color = cat.color)
                        Text(game.name, style = MaterialTheme.typography.titleLarge)
                        Text(game.description, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        if (!boarding) Text(if (game.playedToday) "Play again" else "Play", Modifier.padding(top = 4.dp), style = MaterialTheme.typography.labelLarge, color = linkText())
                    }
                }
                if (boarding) BigButton("Board now", onClick, Modifier.padding(top = 12.dp))
            }
        }
    }
}

@Composable
private fun Terminus(arrived: Boolean) {
    val rail = MaterialTheme.colorScheme.onBackground
    val face = MaterialTheme.colorScheme.surface
    Box(Modifier.fillMaxWidth().drawBehind {
        val x = RAIL_X.toPx(); val y = 34.dp.toPx()
        track(x, 0f, y, rail, rail.copy(alpha = 0.32f))
        if (arrived) engine(x, 14.dp.toPx()) else { drawCircle(rail, 18.dp.toPx(), Offset(x, y)); drawCircle(face, 14.5.dp.toPx(), Offset(x, y)) }
    }) {
        Column(
            Modifier.padding(start = 56.dp).background(Signal, MaterialTheme.shapes.small).border(3.dp, Ink, MaterialTheme.shapes.small).padding(horizontal = 18.dp, vertical = 10.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Image(painterResource(R.drawable.sign_fry_junction), "फ्राय जंक्शन", Modifier.height(22.dp))
            Text("Fried Junction", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.ExtraBold, color = Ink)
            Text(if (arrived) "You have arrived. New line at midnight." else "Finish all three games to arrive", style = MaterialTheme.typography.bodyMedium, color = Ink)
        }
    }
}

@Composable
private fun SeasonTicket(s: HomeUiState) {
    val notch = MaterialTheme.colorScheme.background
    Column(
        Modifier.padding(top = 28.dp).fillMaxWidth().background(TicketPaper, MaterialTheme.shapes.medium).drawWithContent {
            drawContent()
            val y = 104.dp.toPx(); val r = 10.dp.toPx()
            drawCircle(notch, r, Offset(0f, y)); drawCircle(notch, r, Offset(size.width, y))
            drawLine(TicketInk.copy(alpha = 0.45f), Offset(r * 2, y), Offset(size.width - r * 2, y), 2.dp.toPx(), pathEffect = PathEffect.dashPathEffect(floatArrayOf(6.dp.toPx(), 5.dp.toPx())))
        }.padding(horizontal = 20.dp, vertical = 14.dp),
    ) {
        Column(Modifier.height(90.dp)) {
            Row {
                Text("Season ticket", Modifier.weight(1f), style = MaterialTheme.typography.titleSmall, color = TicketInk)
                Text(if (s.user.premium) "First class" else s.user.name.substringBefore(' '), style = MaterialTheme.typography.bodyMedium, color = TicketInk, maxLines = 1)
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text("${s.user.bhejaScore}", style = MaterialTheme.typography.displayLarge, color = TicketInk)
                Spacer(Modifier.width(12.dp))
                Column {
                    Text("Bheja Score", style = MaterialTheme.typography.titleSmall, color = TicketInk)
                    Text("Class: ${s.tier ?: Tiers.forScore(s.user.bhejaScore)}", style = MaterialTheme.typography.titleSmall, color = TicketInk)
                }
            }
        }
        Row(Modifier.padding(top = 14.dp).fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            val days = { n: Int -> if (n == 1) "1 day" else "$n days" }
            Fact("Streak", days(s.daily?.streak ?: s.user.streak)); Fact("Best streak", days(s.user.bestStreak))
            Fact("Stops today", s.daily?.let { "${it.done} of ${it.total}" } ?: "–")
        }
        if (s.user.streakFreeze.usedThisWeek) Text("This week's streak freeze was used.", Modifier.padding(top = 8.dp), style = MaterialTheme.typography.bodyMedium, color = TicketInk)
        s.insight?.let { Text(it, Modifier.padding(top = 8.dp), style = MaterialTheme.typography.bodyMedium, color = TicketInk) }
    }
}

@Composable
private fun Fact(label: String, value: String) = Column {
    Text(label, style = MaterialTheme.typography.bodySmall, color = TicketInk)
    Text(value, style = MaterialTheme.typography.titleMedium, color = TicketInk)
}

@Composable
private fun Notice(title: String, body: String, cta: String? = null, onClick: (() -> Unit)? = null, urgent: Boolean = false) {
    Divider(color = MaterialTheme.colorScheme.outline)
    Row(Modifier.fillMaxWidth().padding(vertical = 14.dp), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.titleMedium, color = if (urgent) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onBackground)
            Text(body, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        if (cta != null && onClick != null) {
            Spacer(Modifier.width(12.dp))
            OutlinedButton(onClick, shape = MaterialTheme.shapes.medium, border = BorderStroke(2.dp, MaterialTheme.colorScheme.outline), contentPadding = PaddingValues(horizontal = 14.dp)) {
                Text(cta, style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onBackground)
            }
        }
    }
}

@Composable
private fun MindRow(game: Game, onClick: () -> Unit) {
    val mind = Category.MIND
    Column(Modifier.fillMaxWidth().clickable(onClick = onClick)) {
        Row(Modifier.padding(vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
            GameThumb(game.id, mind.icon, mind.color, mind.soft, size = 64.dp)
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Text(game.name, style = MaterialTheme.typography.titleMedium)
                Text(game.description, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
        Divider(color = MaterialTheme.colorScheme.outline)
    }
}
