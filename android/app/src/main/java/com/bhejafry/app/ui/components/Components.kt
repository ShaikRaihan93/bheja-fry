package com.bhejafry.app.ui.components

import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.CloudOff
import androidx.compose.material.icons.rounded.LocalFireDepartment
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.bhejafry.app.R
import com.bhejafry.app.data.Tiers
import com.bhejafry.app.ui.theme.Bheja
import com.bhejafry.app.ui.theme.Saffron
import com.bhejafry.app.ui.theme.saffronText

/** The app mark: brain in a kadhai on a saffron disc (same art as the launcher icon). */
@Composable
fun BrandMark(size: Dp = 96.dp, modifier: Modifier = Modifier) {
    // Brand kit v1 mascot: the thinking brain in a saffron kadhai (transparent PNG)
    Image(
        painter = painterResource(R.drawable.brand_symbol),
        contentDescription = "Bheja Fry",
        modifier = modifier.size(size * 1.25f),
    )
}

@Composable
fun ProgressRing(
    progress: Float,
    color: Color,
    modifier: Modifier = Modifier,
    size: Dp = 72.dp,
    stroke: Dp = 8.dp,
    trackColor: Color = color.copy(alpha = 0.18f),
    content: @Composable () -> Unit = {},
) {
    val animated by animateFloatAsState(progress.coerceIn(0f, 1f), tween(900), label = "ring")
    Box(modifier.size(size), contentAlignment = Alignment.Center) {
        Canvas(Modifier.fillMaxSize()) {
            val s = stroke.toPx()
            val arcSize = Size(this.size.width - s, this.size.height - s)
            val topLeft = Offset(s / 2, s / 2)
            drawArc(trackColor, 0f, 360f, false, topLeft, arcSize, style = Stroke(s))
            drawArc(color, -90f, 360f * animated, false, topLeft, arcSize, style = Stroke(s, cap = StrokeCap.Round))
        }
        content()
    }
}

@Composable
fun StreakChip(streak: Int, modifier: Modifier = Modifier, frozen: Boolean = false) {
    val lit = streak > 0
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(50),
        color = if (lit) Bheja.colors.primarySoft else MaterialTheme.colorScheme.surfaceVariant,
    ) {
        Row(Modifier.padding(horizontal = 12.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
            Icon(
                Icons.Rounded.LocalFireDepartment, contentDescription = "Streak",
                tint = if (lit) Saffron else MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.size(20.dp),
            )
            Spacer(Modifier.width(4.dp))
            Text("$streak", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Black)
            // ❄️ = this week's streak freeze was used (one missed day forgiven)
            if (frozen) Text(" ❄️", style = MaterialTheme.typography.titleSmall, modifier = Modifier.semantics { contentDescription = "Streak freeze used this week" })
        }
    }
}

@Composable
fun IconBadge(icon: ImageVector, color: Color, background: Color, size: Dp = 44.dp, modifier: Modifier = Modifier) {
    Box(
        modifier
            .size(size)
            .clip(RoundedCornerShape(size * 0.32f))
            .background(background),
        contentAlignment = Alignment.Center,
    ) {
        Icon(icon, contentDescription = null, tint = color, modifier = Modifier.size(size * 0.56f))
    }
}

@Composable
fun SectionHeader(title: String, modifier: Modifier = Modifier, subtitle: String? = null, action: (@Composable () -> Unit)? = null) {
    Row(modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.ExtraBold)
            if (subtitle != null) {
                Text(subtitle, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
        action?.invoke()
    }
}

@Composable
fun TierPill(tier: String?, score: Int, modifier: Modifier = Modifier, color: Color = Saffron) {
    val name = tier ?: Tiers.forScore(score)
    Surface(modifier = modifier, shape = RoundedCornerShape(50), color = color.copy(alpha = 0.14f)) {
        Text(
            name,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 3.dp),
            style = MaterialTheme.typography.labelMedium,
            color = color,
            fontWeight = FontWeight.Bold,
        )
    }
}

@Composable
fun InsightCard(text: String, modifier: Modifier = Modifier) {
    Surface(modifier = modifier.fillMaxWidth(), shape = MaterialTheme.shapes.large, color = Bheja.colors.primarySoft) {
        Row(Modifier.padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
            IconBadge(Icons.Rounded.AutoAwesome, Saffron, MaterialTheme.colorScheme.surface, size = 36.dp)
            Spacer(Modifier.width(12.dp))
            Column {
                Text("Coach ka gyaan", style = MaterialTheme.typography.labelSmall, color = saffronText())
                Text(text, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.Medium)
            }
        }
    }
}

/** One quiet line in a list: picture, title, short note. Used for the extras on Home. */
@Composable
fun ListTile(emoji: String, tint: Color, title: String, sub: String, onClick: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().clickable(onClick = onClick).padding(horizontal = 14.dp, vertical = 11.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.size(44.dp).clip(RoundedCornerShape(13.dp)).background(tint), contentAlignment = Alignment.Center) { Text(emoji, fontSize = 22.sp) }
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.titleMedium)
            Text(sub, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Icon(Icons.Rounded.ChevronRight, null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

const val WELLBEING_NOTE =
    "Bheja Fry is for practice and wellbeing, not a medical treatment. If you're struggling, talk to a professional. India: Tele-MANAS 14416 (24x7)."

@Composable
fun WellbeingNote(modifier: Modifier = Modifier) {
    Surface(modifier = modifier.fillMaxWidth(), shape = MaterialTheme.shapes.medium, color = Bheja.colors.mindSoft) {
        Row(Modifier.padding(12.dp), verticalAlignment = Alignment.Top) {
            Icon(Icons.Rounded.Favorite, null, tint = Bheja.colors.mind, modifier = Modifier.size(18.dp).padding(top = 2.dp))
            Spacer(Modifier.width(8.dp))
            Text(WELLBEING_NOTE, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurface)
        }
    }
}

@Composable
fun LoadingState(modifier: Modifier = Modifier, text: String = "Heating the kadhai...") {
    Column(modifier.fillMaxSize(), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
        CircularProgressIndicator(color = Saffron)
        Spacer(Modifier.height(12.dp))
        Text(text, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
fun ErrorState(message: String, onRetry: () -> Unit, modifier: Modifier = Modifier) {
    Column(
        modifier.fillMaxSize().padding(32.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        Icon(Icons.Rounded.CloudOff, null, tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(48.dp))
        Spacer(Modifier.height(12.dp))
        Text("Arre! Bheja fry ho gaya", style = MaterialTheme.typography.titleLarge, textAlign = TextAlign.Center)
        Spacer(Modifier.height(4.dp))
        Text(message, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, textAlign = TextAlign.Center)
        Spacer(Modifier.height(16.dp))
        OutlinedButton(onClick = onRetry) { Text("Try again") }
    }
}

@Composable
fun BigButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    loading: Boolean = false,
    container: Color = MaterialTheme.colorScheme.primary,
    content: Color = MaterialTheme.colorScheme.onPrimary,
) {
    Button(
        onClick = onClick,
        enabled = enabled && !loading,
        modifier = modifier.fillMaxWidth().height(56.dp),
        shape = RoundedCornerShape(18.dp),
        colors = ButtonDefaults.buttonColors(containerColor = container, contentColor = content),
    ) {
        if (loading) {
            CircularProgressIndicator(Modifier.size(22.dp), color = content, strokeWidth = 2.5.dp)
        } else {
            Text(text, style = MaterialTheme.typography.labelLarge)
        }
    }
}

@Composable
fun OfflineBanner(modifier: Modifier = Modifier) {
    Surface(modifier = modifier.fillMaxWidth(), color = MaterialTheme.colorScheme.secondaryContainer) {
        Row(Modifier.padding(horizontal = 16.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Rounded.CloudOff, null, tint = MaterialTheme.colorScheme.onSecondaryContainer, modifier = Modifier.size(16.dp))
            Spacer(Modifier.width(8.dp))
            Text(
                "Offline: showing your last synced data",
                style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSecondaryContainer,
            )
        }
    }
}

/** One picture per game, the same as the web app's game cards. */
val GAME_GLYPH: Map<String, String> = mapOf(
    "ticket-checker" to "🎫", "platform-change" to "🚉", "exact-change" to "🪙", "odd-coach-out" to "🚃", "shunting-yard" to "🚂",
    "stroop-rush" to "🎨", "schulte-table" to "🔢", "signal-hunt" to "📡", "dot-flash" to "✨",
    "memory-palace" to "🏠", "running-total" to "🧮", "pattern-recall" to "🟪",
    "number-rush" to "☄️", "make-24" to "🃏", "target-number" to "🎯", "true-false-blitz" to "⚡",
    "sequence-sleuth" to "🔍", "estimate-it" to "📏", "fraction-line" to "📐",
    "proverb-puzzle" to "📜", "fill-the-blank" to "✏️", "word-forge" to "🔨", "mini-crossword" to "🧩",
    "hangman" to "🥟", "synonym-snap" to "🫰",
    "dual-n-back" to "🔁", "tower-tadka" to "🥞", "rule-flip" to "🔀", "trail-switch" to "🧵", "symbol-swap" to "🔣",
    "thinking-traps" to "🪤", "thought-record" to "📝", "box-breathing" to "🫁", "grounding-54321" to "🖐️", "focus-sprint" to "🍵",
    "finger-taps" to "👌", "fist-point" to "✊", "thumb-point" to "👍", "index-pinky" to "🤙", "nose-ear" to "👃",
)

/** A game's thumbnail: its emoji on a rounded tile (falls back to the category icon for unknown ids). */
@Composable
fun GameThumb(gameId: String, fallback: ImageVector, color: Color, background: Color, size: Dp = 44.dp, modifier: Modifier = Modifier) {
    val glyph = GAME_GLYPH[gameId] ?: return IconBadge(fallback, color, background, size, modifier)
    Box(
        modifier
            .size(size)
            .clip(RoundedCornerShape(size * 0.32f))
            .background(background),
        contentAlignment = Alignment.Center,
    ) {
        Text(glyph, fontSize = (size.value * 0.52f).sp)
    }
}
