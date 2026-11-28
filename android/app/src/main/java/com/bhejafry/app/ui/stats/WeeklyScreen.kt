package com.bhejafry.app.ui.stats

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.core.content.FileProvider
import com.bhejafry.app.R
import com.bhejafry.app.container
import com.bhejafry.app.data.WeeklyReport
import com.bhejafry.app.ui.components.Category
import com.bhejafry.app.ui.components.ErrorState
import com.bhejafry.app.ui.components.LoadingState
import com.bhejafry.app.ui.theme.Bheja
import com.bhejafry.app.ui.theme.Saffron
import com.bhejafry.app.ui.theme.saffronText
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale

private val DAY = listOf("M", "T", "W", "T", "F", "S", "S")
private fun signed(n: Int) = if (n > 0) "+$n" else "$n"
private fun plural(n: Int, one: String, many: String) = "$n ${if (n == 1) one else many}"
private fun range(w: WeeklyReport): String {
    val f = DateTimeFormatter.ofPattern("d MMM", Locale.ENGLISH)
    return runCatching { "${LocalDate.parse(w.from).format(f)} – ${LocalDate.parse(w.to).format(f)}" }.getOrDefault("")
}

/** Mon–Sun summary (needs the server) with a shareable PNG card. */
@Composable
fun WeeklyScreen(onBack: () -> Unit) {
    val c = LocalContext.current.container
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    val isSunday = LocalDate.now().dayOfWeek == DayOfWeek.SUNDAY
    // weeksAgo -1 = this week so far; 0 = the week ending on the latest Sunday
    val choices = buildList {
        if (!isSunday) add(-1 to "This week so far")
        add(0 to if (isSunday) "This week" else "Last week")
        add(1 to if (isSunday) "Last week" else "2 weeks ago")
        add(2 to if (isSunday) "2 weeks ago" else "3 weeks ago")
    }
    var weeksAgo by rememberSaveable { mutableStateOf(0) }
    var report by remember { mutableStateOf<WeeklyReport?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    var sharing by remember { mutableStateOf(false) }
    var reload by remember { mutableStateOf(0) }
    val name = c.session.user?.name?.substringBefore(' ').orEmpty()

    LaunchedEffect(weeksAgo, reload) {
        report = null; error = null
        c.repository.weekly(weeksAgo).onSuccess { report = it }.onFailure {
            error = if ((it as? com.bhejafry.app.data.ApiException)?.isNetwork == true)
                "The weekly report needs a connection to the Bheja Fry server. Your games still count offline and sync later."
            else it.message ?: "Couldn't load your week."
        }
    }

    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) { Icon(Icons.Rounded.ArrowBack, contentDescription = "Back") }
            Text("Weekly report", style = MaterialTheme.typography.titleLarge, modifier = Modifier.weight(1f))
        }
        Row(Modifier.horizontalScroll(rememberScrollState()).padding(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            choices.forEach { (v, label) ->
                FilterChip(
                    selected = weeksAgo == v, onClick = { weeksAgo = v }, label = { Text(label) },
                    colors = FilterChipDefaults.filterChipColors(selectedContainerColor = Bheja.colors.primarySoft),
                )
            }
        }
        val w = report
        when {
            error != null -> ErrorState(error!!, onRetry = { reload++ })
            w == null -> LoadingState(text = "Plating your week...")
            else -> Column(
                Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 20.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp),
            ) {
                Surface(shape = MaterialTheme.shapes.large, color = Bheja.colors.primarySoft) {
                    Column(Modifier.fillMaxWidth().padding(16.dp)) {
                        Text(range(w).uppercase() + if (w.inProgress) " · IN PROGRESS" else "", style = MaterialTheme.typography.labelMedium, color = saffronText(), fontWeight = FontWeight.Black)
                        Spacer(Modifier.height(4.dp))
                        Text(w.headline, style = MaterialTheme.typography.titleLarge)
                        Spacer(Modifier.height(14.dp))
                        WeekBars(w)
                        Spacer(Modifier.height(14.dp))
                        Button(
                            onClick = {
                                sharing = true
                                scope.launch {
                                    runCatching { shareCard(ctx, w, name) }.onFailure { error = "Couldn't create the card: ${it.message}" }
                                    sharing = false
                                }
                            },
                            enabled = !sharing,
                            colors = ButtonDefaults.buttonColors(containerColor = Saffron, contentColor = Color(0xFF2B1B2F)),
                        ) {
                            Icon(Icons.Rounded.Share, null); Spacer(Modifier.width(8.dp))
                            Text(if (sharing) "Preparing..." else "Share card", fontWeight = FontWeight.Bold)
                        }
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Tile("${w.minutes}", "minutes", Modifier.weight(1f))
                    Tile("${w.daysTrained}/7", "days", Modifier.weight(1f))
                    Tile("${w.plays}", "games", Modifier.weight(1f))
                }
                Section("Skill changes") {
                    w.skills.forEach { s ->
                        Row(Modifier.fillMaxWidth().padding(vertical = 5.dp), verticalAlignment = Alignment.CenterVertically) {
                            Text(s.label, style = MaterialTheme.typography.bodyMedium, modifier = Modifier.weight(1.3f))
                            Box(Modifier.weight(1.4f).height(8.dp).clip(RoundedCornerShape(50)).background(MaterialTheme.colorScheme.surfaceVariant)) {
                                Box(Modifier.fillMaxHeight().fillMaxWidth((s.after / 1000f).coerceIn(0f, 1f)).clip(RoundedCornerShape(50)).background(Saffron))
                            }
                            Text(
                                when { s.isNew -> "NEW"; s.after == 0 -> "–"; s.change == 0 -> "="; else -> signed(s.change) },
                                style = MaterialTheme.typography.labelLarge,
                                color = when { s.isNew -> Bheja.colors.language; s.change > 0 -> Bheja.colors.success; s.change < 0 -> MaterialTheme.colorScheme.error; else -> MaterialTheme.colorScheme.onSurfaceVariant },
                                modifier = Modifier.width(48.dp).padding(start = 8.dp),
                            )
                        }
                    }
                }
                Section("Highlights") {
                    val lines = buildList {
                        add("🧠  Bheja Score ${w.bhejaScore.after}" + (if (w.bhejaScore.change != 0) " (${signed(w.bhejaScore.change)})" else "") + (w.bhejaScore.tier?.let { " · $it" } ?: ""))
                        w.bestGame?.let { add("🏆  Best game: ${it.name}, ${"%,d".format(it.score)} at level ${it.level}") }
                        w.topSkill?.let { add("📈  Most improved: ${it.label} (${signed(it.change)})") }
                        if (w.newSkills > 0) add("🌱  New skills: " + w.skills.filter { it.isNew }.joinToString { it.label })
                        if (w.newBests > 0) add("⭐  ${plural(w.newBests, "new personal best", "new personal bests")}")
                        w.categories.firstOrNull()?.let { add("🍽️  Most played: ${Category.of(it.category).label} (${plural(it.plays, "game", "games")})") }
                        if (w.days.any { it.frozen }) add("❄️  Streak freeze forgave one missed day")
                        add("🔥  Streak: ${plural(w.streak, "day", "days")}")
                        if (w.plays == 0) add("No games this week yet. Three quick ones today?")
                    }
                    lines.forEach { Text(it, style = MaterialTheme.typography.bodyMedium, modifier = Modifier.padding(vertical = 4.dp)) }
                }
                Spacer(Modifier.height(8.dp))
            }
        }
    }
}

@Composable
private fun WeekBars(w: WeeklyReport) {
    val max = (w.days.maxOfOrNull { it.plays } ?: 1).coerceAtLeast(1)
    Row(
        Modifier.fillMaxWidth().height(84.dp).semantics { contentDescription = "Trained ${w.daysTrained} of 7 days" },
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        w.days.forEachIndexed { i, d ->
            Column(Modifier.weight(1f).fillMaxHeight(), horizontalAlignment = Alignment.CenterHorizontally) {
                // bar area takes the remaining height, so the day letter below always fits
                Box(Modifier.weight(1f).fillMaxWidth(), contentAlignment = Alignment.BottomCenter) {
                    val frac = if (d.plays > 0) 0.35f + 0.65f * d.plays / max else 0.1f
                    Box(
                        Modifier.fillMaxWidth().fillMaxHeight(frac).clip(RoundedCornerShape(8.dp))
                            .background(if (d.plays > 0) Saffron else if (d.frozen) Color(0xFFB5DCF5) else MaterialTheme.colorScheme.surfaceVariant),
                        contentAlignment = Alignment.Center,
                    ) { if (d.frozen) Text("❄", style = MaterialTheme.typography.labelSmall) }
                }
                Spacer(Modifier.height(4.dp))
                Text(DAY[i], style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
}

@Composable
private fun Tile(value: String, label: String, modifier: Modifier) {
    Surface(modifier = modifier, shape = MaterialTheme.shapes.large, color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)) {
        Column(Modifier.padding(12.dp)) {
            Text(value, style = MaterialTheme.typography.headlineMedium, color = saffronText())
            Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

@Composable
private fun Section(title: String, content: @Composable () -> Unit) {
    Surface(shape = MaterialTheme.shapes.large, color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)) {
        Column(Modifier.fillMaxWidth().padding(16.dp)) {
            Text(title, style = MaterialTheme.typography.titleMedium)
            Spacer(Modifier.height(8.dp))
            content()
        }
    }
}

// ---------------------------------------------------------------- share card (1080×1350, same layout as the web card)
private suspend fun shareCard(ctx: Context, w: WeeklyReport, name: String) {
    val file = withContext(Dispatchers.Default) {
        val bmp = drawCard(ctx, w, name)
        val dir = File(ctx.cacheDir, "share").apply { mkdirs() }
        File(dir, "bheja-fry-week-${w.from}.png").also { f -> f.outputStream().use { bmp.compress(Bitmap.CompressFormat.PNG, 100, it) } }
    }
    val uri = FileProvider.getUriForFile(ctx, "${ctx.packageName}.files", file)
    val send = Intent(Intent.ACTION_SEND).apply {
        type = "image/png"
        putExtra(Intent.EXTRA_STREAM, uri)
        putExtra(Intent.EXTRA_TEXT, "My Bheja Fry week: ${w.headline}")
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    }
    ctx.startActivity(Intent.createChooser(send, "Share your week").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
}

private fun drawCard(ctx: Context, w: WeeklyReport, name: String): Bitmap {
    val W = 1080f; val H = 1350f
    val bmp = Bitmap.createBitmap(W.toInt(), H.toInt(), Bitmap.Config.ARGB_8888)
    val cv = Canvas(bmp)
    val saffron = 0xFFFF9200.toInt(); val ink = 0xFF2B1B2F.toInt(); val muted = 0xFF6E5E72.toInt(); val cream = 0xFFFFF6EA.toInt()
    val bold = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
    fun paint(color: Int, size: Float, tf: Typeface = bold, align: Paint.Align = Paint.Align.LEFT) =
        Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = color; textSize = size; typeface = tf; textAlign = align }

    cv.drawRect(0f, 0f, W, H, Paint().apply { shader = LinearGradient(0f, 0f, W, H, 0xFFFFB347.toInt(), 0xFFFF6B4A.toInt(), Shader.TileMode.CLAMP) })
    val bubble = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0x1FFFFFFF }
    cv.drawCircle(930f, 120f, 220f, bubble); cv.drawCircle(120f, 1240f, 260f, bubble)

    BitmapFactory.decodeResource(ctx.resources, R.drawable.brand_symbol)?.let { logo ->
        cv.drawBitmap(logo, null, RectF(72f, 64f, 168f, 160f), Paint(Paint.FILTER_BITMAP_FLAG))
    }
    cv.drawText("Bheja Fry", 186f, 118f, paint(0xFFFFFFFF.toInt(), 52f))
    cv.drawText("Weekly report · ${range(w)}", 188f, 158f, paint(0xFFFFFFFF.toInt(), 30f, Typeface.DEFAULT))

    cv.drawRoundRect(RectF(56f, 210f, W - 56f, H - 90f), 48f, 48f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = cream })
    cv.drawText(if (name.isBlank()) "My week" else "$name's week", 104f, 300f, paint(ink, 56f))
    cv.drawText(w.headline.take(60), 104f, 352f, paint(muted, 30f, Typeface.DEFAULT))

    val tiles = listOf("${w.minutes}" to "minutes trained", "${w.daysTrained}/7" to "days trained", "${w.plays}" to "games played")
    val tw = (W - 208f - 40f) / 3
    tiles.forEachIndexed { i, (big, small) ->
        val x = 104f + i * (tw + 20f); val y = 430f
        cv.drawRoundRect(RectF(x, y, x + tw, y + 170f), 28f, 28f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0xFFFFFFFF.toInt() })
        cv.drawText(big, x + tw / 2, y + 96f, paint(saffron, 72f, align = Paint.Align.CENTER))
        cv.drawText(small, x + tw / 2, y + 140f, paint(muted, 26f, Typeface.DEFAULT, Paint.Align.CENTER))
    }

    val dw = (W - 208f) / 7
    w.days.forEachIndexed { i, d ->
        val cx = 104f + dw * i + dw / 2; val y = 680f
        cv.drawCircle(cx, y, 34f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = if (d.plays > 0) saffron else if (d.frozen) 0xFFD6ECFA.toInt() else 0xFFEADFD3.toInt() })
        cv.drawText(if (d.plays > 0) "✓" else if (d.frozen) "❄" else DAY[i], cx, y + 10f, paint(if (d.plays > 0) 0xFFFFFFFF.toInt() else muted, 28f, align = Paint.Align.CENTER))
    }

    val facts = buildList {
        add(Triple("🧠", "Bheja Score", "${w.bhejaScore.after}" + (if (w.bhejaScore.change != 0) " (${signed(w.bhejaScore.change)})" else "") + (w.bhejaScore.tier?.let { " · $it" } ?: "")))
        w.topSkill?.let { add(Triple("📈", "Most improved", "${it.label} ${signed(it.change)}")) }
        w.bestGame?.let { add(Triple("🏆", "Best game", "${it.name} · ${"%,d".format(it.score)}")) }
        if (w.newBests > 0) add(Triple("⭐", "Personal bests", plural(w.newBests, "new best", "new bests")))
        if (w.streak > 0) add(Triple("🔥", "Streak", plural(w.streak, "day", "days")))
    }.take(5)
    facts.forEachIndexed { i, (ico, label, value) ->
        val y = 810f + i * 72f
        cv.drawText(ico, 104f, y + 14f, paint(ink, 40f, Typeface.DEFAULT))
        cv.drawText(label, 168f, y + 10f, paint(muted, 28f, Typeface.DEFAULT))
        cv.drawText(value, W - 104f, y + 12f, paint(ink, 34f, align = Paint.Align.RIGHT))
    }
    cv.drawText("Train your bheja daily · Bheja Fry", W / 2, H - 40f, paint(0xFFFFFFFF.toInt(), 30f, align = Paint.Align.CENTER))
    return bmp
}
