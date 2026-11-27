package com.bhejafry.app.ui.stats

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.dp
import com.bhejafry.app.data.HistoryPoint
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sin

data class RadarAxis(val label: String, val tier: String, val score: Int, val color: Color)

private const val RADAR_RADIUS_FRACTION = 0.29f

private fun axisAngle(i: Int, n: Int): Double = -PI / 2 + 2 * PI * i / n

/** N-axis skill radar ("Bheja Map"). Rings mark the tier boundaries (200/400/600/800/1000). */
@Composable
fun RadarChart(axes: List<RadarAxis>, color: Color, modifier: Modifier = Modifier) {
    val anim = remember { Animatable(0f) }
    LaunchedEffect(axes) { anim.snapTo(0f); anim.animateTo(1f, tween(900, easing = FastOutSlowInEasing)) }
    val grid = MaterialTheme.colorScheme.outlineVariant
    val surface = MaterialTheme.colorScheme.surface
    val n = axes.size.coerceAtLeast(3)

    Layout(
        modifier = modifier.drawBehind {
            val cx = size.width / 2f
            val cy = size.height / 2f
            val r = min(size.width, size.height) * RADAR_RADIUS_FRACTION
            fun pt(i: Int, frac: Float): Offset {
                val a = axisAngle(i, n)
                return Offset(cx + (cos(a) * r * frac).toFloat(), cy + (sin(a) * r * frac).toFloat())
            }
            // tier rings
            for (ring in 1..5) {
                val f = ring / 5f
                val path = Path().apply {
                    for (i in 0 until n) { val p = pt(i, f); if (i == 0) moveTo(p.x, p.y) else lineTo(p.x, p.y) }
                    close()
                }
                drawPath(
                    path, grid,
                    style = Stroke(width = 1.dp.toPx(), pathEffect = if (ring < 5) PathEffect.dashPathEffect(floatArrayOf(6f, 6f)) else null),
                )
            }
            for (i in 0 until n) drawLine(grid, Offset(cx, cy), pt(i, 1f), strokeWidth = 1.dp.toPx())
            if (axes.isEmpty()) return@drawBehind
            // values (min 4% so a zero still shows a dot near the centre)
            val shape = Path().apply {
                axes.forEachIndexed { i, ax ->
                    val p = pt(i, ((ax.score / 1000f).coerceIn(0.04f, 1f)) * anim.value)
                    if (i == 0) moveTo(p.x, p.y) else lineTo(p.x, p.y)
                }
                close()
            }
            drawPath(shape, color.copy(alpha = 0.22f))
            drawPath(shape, color, style = Stroke(width = 2.5.dp.toPx(), join = StrokeJoin.Round))
            axes.forEachIndexed { i, ax ->
                val p = pt(i, ((ax.score / 1000f).coerceIn(0.04f, 1f)) * anim.value)
                drawCircle(surface, radius = 6.dp.toPx(), center = p)
                drawCircle(ax.color, radius = 4.dp.toPx(), center = p)
            }
        },
        content = {
            axes.forEach { ax ->
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(ax.label, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
                    Text("${ax.tier} · ${ax.score}", style = MaterialTheme.typography.labelSmall, color = ax.color, textAlign = TextAlign.Center)
                }
            }
        },
    ) { measurables, constraints ->
        val w = constraints.maxWidth
        val h = (w * 0.92f).roundToInt()
        val cx = w / 2f
        val cy = h / 2f
        val r = min(w, h) * RADAR_RADIUS_FRACTION
        val gap = 10.dp.toPx()
        val labelMax = (w * 0.30f).roundToInt()
        val placeables = measurables.map { it.measure(Constraints(maxWidth = labelMax)) }
        layout(w, h) {
            placeables.forEachIndexed { i, p ->
                val a = axisAngle(i, n)
                val c = cos(a)
                val s = sin(a)
                val ax = cx + (c * (r + gap)).toFloat()
                val ay = cy + (s * (r + gap)).toFloat()
                val x = when {
                    c > 0.3 -> ax
                    c < -0.3 -> ax - p.width
                    else -> ax - p.width / 2f
                }
                val y = when {
                    s < -0.3 -> ay - p.height
                    s > 0.3 -> ay
                    else -> ay - p.height / 2f
                }
                p.place(x.roundToInt().coerceIn(0, (w - p.width).coerceAtLeast(0)), y.roundToInt().coerceIn(0, (h - p.height).coerceAtLeast(0)))
            }
        }
    }
}

private val MONTHS = arrayOf("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")

fun shortDate(iso: String): String {
    val parts = iso.take(10).split("-")
    if (parts.size != 3) return iso
    val m = parts[1].toIntOrNull()?.minus(1) ?: return iso
    return "${parts[2].trimStart('0')} ${MONTHS.getOrElse(m) { "" }}"
}

/** 30-day Bheja Score trend drawn with Canvas: smoothed line, gradient fill, last point highlighted. */
@Composable
fun LineChart(points: List<HistoryPoint>, color: Color, modifier: Modifier = Modifier) {
    val anim = remember { Animatable(0f) }
    LaunchedEffect(points) { anim.snapTo(0f); anim.animateTo(1f, tween(1000, easing = FastOutSlowInEasing)) }
    val grid = MaterialTheme.colorScheme.outlineVariant
    val surface = MaterialTheme.colorScheme.surface
    val maxV = (points.maxOfOrNull { it.score } ?: 0).coerceAtLeast(100) * 1.15f
    val minV = 0f

    Column(modifier) {
        Canvas(Modifier.fillMaxWidth().height(170.dp)) {
            val w = size.width
            val h = size.height
            for (i in 0..3) {
                val y = h * i / 3f
                drawLine(grid, Offset(0f, y), Offset(w, y), strokeWidth = 1.dp.toPx(), pathEffect = PathEffect.dashPathEffect(floatArrayOf(8f, 8f)))
            }
            if (points.isEmpty()) return@Canvas
            val step = if (points.size > 1) w / (points.size - 1) else 0f
            val pts = points.mapIndexed { i, p ->
                val x = if (points.size > 1) i * step else w / 2f
                val y = h - (p.score - minV) / (maxV - minV) * h * anim.value
                Offset(x, y)
            }
            val line = Path().apply {
                moveTo(pts[0].x, pts[0].y)
                for (i in 1 until pts.size) {
                    val p0 = pts[i - 1]
                    val p1 = pts[i]
                    val mx = (p0.x + p1.x) / 2f
                    cubicTo(mx, p0.y, mx, p1.y, p1.x, p1.y)
                }
            }
            val fill = Path().apply {
                addPath(line)
                lineTo(pts.last().x, h)
                lineTo(pts.first().x, h)
                close()
            }
            drawPath(fill, Brush.verticalGradient(listOf(color.copy(alpha = 0.30f), color.copy(alpha = 0.0f)), startY = 0f, endY = h))
            drawPath(line, color, style = Stroke(width = 3.dp.toPx(), cap = StrokeCap.Round, join = StrokeJoin.Round))
            val last = pts.last()
            drawCircle(color.copy(alpha = 0.25f), radius = 10.dp.toPx(), center = last)
            drawCircle(surface, radius = 6.dp.toPx(), center = last)
            drawCircle(color, radius = 4.dp.toPx(), center = last)
        }
        Spacer(Modifier.height(6.dp))
        Row(Modifier.fillMaxWidth()) {
            Text(points.firstOrNull()?.let { shortDate(it.date) }.orEmpty(), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Spacer(Modifier.weight(1f))
            Text(points.lastOrNull()?.let { "Today · ${it.score}" }.orEmpty(), style = MaterialTheme.typography.labelSmall, color = color)
        }
    }
}
