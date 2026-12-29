package com.bhejafry.app.ui.components

import android.graphics.Paint
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.ImageShader
import androidx.compose.ui.graphics.ShaderBrush
import androidx.compose.ui.graphics.TileMode
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.bhejafry.app.R
import com.bhejafry.app.container
import com.bhejafry.app.data.AuthState
import com.bhejafry.app.ui.theme.CoachBlue
import com.bhejafry.app.ui.theme.Ink
import com.bhejafry.app.ui.theme.Led
import com.bhejafry.app.ui.theme.Signal

/** The yellow station name board across the top of every tab. */
@Composable
fun StationSign(onProfile: () -> Unit) {
    val auth by LocalContext.current.container.session.state.collectAsStateWithLifecycle()
    val user = (auth as? AuthState.LoggedIn)?.user ?: return
    Column(Modifier.fillMaxWidth().background(Signal)) {
        Row(Modifier.padding(start = 14.dp, end = 16.dp, top = 6.dp, bottom = 6.dp), verticalAlignment = Alignment.CenterVertically) {
            Image(painterResource(R.drawable.brand_symbol), null, Modifier.size(44.dp))
            Spacer(Modifier.width(8.dp))
            Column(Modifier.weight(1f)) {
                Image(painterResource(R.drawable.sign_bheja_fry), "भेजा फ्राय", Modifier.height(20.dp))
                Text("Bheja Fry", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.ExtraBold, lineHeight = 22.sp, color = Ink)
            }
            Text("Streak ", style = MaterialTheme.typography.bodyMedium, color = Ink)
            Text("${user.streak}", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.ExtraBold, color = Ink)
            Spacer(Modifier.width(10.dp))
            Box(Modifier.size(48.dp).clip(CircleShape).clickable(onClickLabel = "Profile", onClick = onProfile).padding(2.dp).border(3.dp, Ink, CircleShape), contentAlignment = Alignment.Center) {
                Text(user.name.trim().firstOrNull()?.uppercase() ?: "B", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.ExtraBold, color = Ink)
            }
        }
        Box(Modifier.fillMaxWidth().height(5.dp).background(Ink))
    }
}

/** Text on a dot-matrix display: solid letters seen through a grid of holes. */
@Composable
fun LedText(text: String, style: TextStyle, modifier: Modifier = Modifier, color: Color = Led, maxLines: Int = 1) {
    Text(
        text, style = style, color = color, maxLines = maxLines, overflow = TextOverflow.Ellipsis, fontWeight = FontWeight.Bold,
        modifier = modifier.graphicsLayer(compositingStrategy = CompositingStrategy.Offscreen).drawWithCache {
            val cell = 2.4.dp.toPx().toInt().coerceAtLeast(3)
            val tile = ImageBitmap(cell, cell)
            android.graphics.Canvas(tile.asAndroidBitmap()).apply {
                drawColor(0x55000000)
                drawCircle(cell / 2f, cell / 2f, cell * 0.5f, Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = 0xFF000000.toInt() })
            }
            val holes = ShaderBrush(ImageShader(tile, TileMode.Repeated, TileMode.Repeated))
            onDrawWithContent { drawContent(); drawRect(holes, blendMode = BlendMode.DstIn) }
        },
    )
}

/** Two rails over sleepers, centred on [x], between two heights. */
fun DrawScope.track(x: Float, from: Float, to: Float, rail: Color, sleeper: Color) {
    val half = 13.dp.toPx(); val gap = 6.dp.toPx(); val step = 13.dp.toPx(); val w = 2.6.dp.toPx()
    var y = from
    while (y < to) { drawRect(sleeper, Offset(x - half, y), Size(half * 2, minOf(4.5.dp.toPx(), to - y))); y += step }
    for (dx in listOf(-gap, gap)) drawRect(rail, Offset(x + dx - w / 2, from), Size(w, to - from))
}

/** The front of the engine, waiting at the next stop. */
fun DrawScope.engine(x: Float, top: Float) {
    val u = 1.dp.toPx(); val l = x - 21 * u
    fun r(c: Color, a: Float, b: Float, w: Float, h: Float, round: Float = 0f) =
        drawRoundRect(c, Offset(l + a * u, top + b * u), Size(w * u, h * u), androidx.compose.ui.geometry.CornerRadius(round * u))
    r(CoachBlue, 4f, 0f, 34f, 38f, 9f); r(CoachBlue, 4f, 20f, 34f, 18f)
    r(Signal, 4f, 23f, 34f, 6f)
    r(Color(0xFFDCE8F2), 8f, 8f, 12f, 11f, 2f); r(Color(0xFFDCE8F2), 22f, 8f, 12f, 11f, 2f)
    r(Color(0xFFFFF3C4), 17f, 3f, 8f, 2.6f)
    drawCircle(Color(0xFFFFF3C4), 2.6f * u, Offset(l + 11 * u, top + 33 * u)); drawCircle(Color(0xFFFFF3C4), 2.6f * u, Offset(l + 31 * u, top + 33 * u))
    r(Color(0xFF23282B), 1f, 37f, 40f, 9f, 2f)
}
