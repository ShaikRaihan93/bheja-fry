package com.bhejafry.app.ui.theme

import android.app.Activity
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ColorScheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.ExperimentalTextApi
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.view.WindowCompat
import com.bhejafry.app.R

// Bheja Express palette (mirrors src/main/resources/static/css/express.css)
val Signal = Color(0xFFFFC72C)         // station-sign yellow: signs, buttons, switches
val SignalDeep = Color(0xFFD9A200)
val CoachBlue = Color(0xFF1B3F8B)      // links and small icons on light backgrounds
val Coral = Color(0xFFC2364B)
val Ink = Color(0xFF15191B)            // text, and anything printed on yellow
val Gold = Color(0xFFD9A200)
val Success = Color(0xFF0F7A41)
val Danger = Color(0xFFB3261E)
val Board = Color(0xFF0D0F0E)          // departures board
val Led = Color(0xFFFFB52E)
val TicketPaper = Color(0xFFF4D9A0)
val TicketInk = Color(0xFF2B2005)

@Immutable
data class BhejaColors(
    val focus: Color, val focusSoft: Color,
    val memory: Color, val memorySoft: Color,
    val math: Color, val mathSoft: Color,
    val language: Color, val languageSoft: Color,
    val executive: Color, val executiveSoft: Color,
    val mind: Color, val mindSoft: Color,
    val move: Color, val moveSoft: Color,
    val gold: Color, val goldSoft: Color,
    val success: Color, val successSoft: Color,
    val primarySoft: Color,
    val isDark: Boolean,
)

private val LightBheja = BhejaColors(
    focus = Color(0xFF0A7470), focusSoft = Color(0xFFD0E4E3),
    memory = Color(0xFF6A3FB5), memorySoft = Color(0xFFE1D9F0),
    math = Color(0xFF1D5BBF), mathSoft = Color(0xFFD2DEF2),
    language = Color(0xFFB8256B), languageSoft = Color(0xFFF1D3E1),
    executive = Color(0xFF8A5E00), executiveSoft = Color(0xFFE8DFCC),
    mind = Color(0xFF47750F), mindSoft = Color(0xFFDAE4CF),
    move = Color(0xFFC2364B), moveSoft = Color(0xFFF3D7DB),
    gold = Gold, goldSoft = Color(0xFFFFEDB8),
    success = Success, successSoft = Color(0xFFD2EBDC),
    primarySoft = Color(0xFFFFEDB8),
    isDark = false,
)

private val DarkBheja = BhejaColors(
    focus = Color(0xFF3DBDB8), focusSoft = Color(0xFF123634),
    memory = Color(0xFFB79AF0), memorySoft = Color(0xFF2F2449),
    math = Color(0xFF86B0F7), mathSoft = Color(0xFF1B2F52),
    language = Color(0xFFF08DB9), languageSoft = Color(0xFF451E33),
    executive = Color(0xFFDDAE45), executiveSoft = Color(0xFF3B2F10),
    mind = Color(0xFF9CCB5A), mindSoft = Color(0xFF273716),
    move = Color(0xFFF08B99), moveSoft = Color(0xFF471F26),
    gold = Signal, goldSoft = Color(0xFF4A3A08),
    success = Color(0xFF5CCB8A), successSoft = Color(0xFF14382A),
    primarySoft = Color(0xFF4A3A08),
    isDark = true,
)

private val LightScheme: ColorScheme = lightColorScheme(
    // primary colours Material's text buttons and field focus, so it must read on white; filled buttons use Signal directly
    primary = CoachBlue, onPrimary = Color.White,
    primaryContainer = Color(0xFFFFEDB8), onPrimaryContainer = Ink,
    secondary = CoachBlue, onSecondary = Color.White,
    secondaryContainer = Color(0xFFD3DBD8), onSecondaryContainer = Ink,
    tertiary = Coral, onTertiary = Color.White,
    background = Color(0xFFE3E8E6), onBackground = Ink,
    surface = Color(0xFFFFFFFF), onSurface = Ink,
    surfaceVariant = Color(0xFFD3DBD8), onSurfaceVariant = Color(0xFF4F5A5C),
    outline = Color(0xFFB9C4C1), outlineVariant = Color(0xFFCDD6D3),
    error = Danger, onError = Color.White,
    errorContainer = Color(0xFFF6DAD7), onErrorContainer = Color(0xFF6B130E),
)

private val DarkScheme: ColorScheme = darkColorScheme(
    primary = Signal, onPrimary = Ink,
    primaryContainer = Color(0xFF4A3A08), onPrimaryContainer = Color(0xFFFFEDB8),
    secondary = Color(0xFF9DBBFF), onSecondary = Ink,
    secondaryContainer = Color(0xFF2B3438), onSecondaryContainer = Color(0xFFEDF1F0),
    tertiary = Color(0xFFF08B99), onTertiary = Ink,
    background = Color(0xFF14191B), onBackground = Color(0xFFEDF1F0),
    surface = Color(0xFF1F2629), onSurface = Color(0xFFEDF1F0),
    surfaceVariant = Color(0xFF2B3438), onSurfaceVariant = Color(0xFFA7B3B4),
    outline = Color(0xFF3B474B), outlineVariant = Color(0xFF2F393D),
    error = Color(0xFFF0736A), onError = Ink,
    errorContainer = Color(0xFF47201D), onErrorContainer = Color(0xFFF6DAD7),
)

// The same variable fonts the web app ships. Weight axes need Android 8+; older phones get the default weight.
@OptIn(ExperimentalTextApi::class)
private fun family(res: Int, vararg weights: FontWeight) = FontFamily(
    weights.map { Font(res, it, variationSettings = FontVariation.Settings(FontVariation.weight(it.weight))) },
)
private val Display = family(R.font.baloo2, FontWeight.Bold, FontWeight.ExtraBold)
private val Body = family(R.font.inter, FontWeight.Normal, FontWeight.Medium, FontWeight.SemiBold, FontWeight.Bold)

val BhejaTypography = Typography(
    displayLarge = TextStyle(fontFamily = Display, fontWeight = FontWeight.ExtraBold, fontSize = 52.sp, lineHeight = 56.sp, letterSpacing = 0.sp),
    displayMedium = TextStyle(fontFamily = Display, fontWeight = FontWeight.ExtraBold, fontSize = 40.sp, lineHeight = 44.sp, letterSpacing = 0.sp),
    displaySmall = TextStyle(fontFamily = Display, fontWeight = FontWeight.ExtraBold, fontSize = 32.sp, lineHeight = 38.sp, letterSpacing = 0.sp),
    headlineLarge = TextStyle(fontFamily = Display, fontWeight = FontWeight.ExtraBold, fontSize = 28.sp, lineHeight = 34.sp, letterSpacing = 0.sp),
    headlineMedium = TextStyle(fontFamily = Display, fontWeight = FontWeight.ExtraBold, fontSize = 24.sp, lineHeight = 30.sp, letterSpacing = 0.sp),
    headlineSmall = TextStyle(fontFamily = Display, fontWeight = FontWeight.Bold, fontSize = 20.sp, lineHeight = 26.sp),
    titleLarge = TextStyle(fontFamily = Display, fontWeight = FontWeight.Bold, fontSize = 20.sp, lineHeight = 26.sp),
    titleMedium = TextStyle(fontFamily = Display, fontWeight = FontWeight.Bold, fontSize = 18.sp, lineHeight = 22.sp),
    titleSmall = TextStyle(fontFamily = Body, fontWeight = FontWeight.SemiBold, fontSize = 14.sp, lineHeight = 20.sp),
    bodyLarge = TextStyle(fontFamily = Body, fontWeight = FontWeight.Normal, fontSize = 16.sp, lineHeight = 24.sp),
    bodyMedium = TextStyle(fontFamily = Body, fontWeight = FontWeight.Normal, fontSize = 14.sp, lineHeight = 20.sp),
    bodySmall = TextStyle(fontFamily = Body, fontWeight = FontWeight.Normal, fontSize = 13.sp, lineHeight = 18.sp),
    labelLarge = TextStyle(fontFamily = Body, fontWeight = FontWeight.Bold, fontSize = 15.sp, lineHeight = 20.sp),
    labelMedium = TextStyle(fontFamily = Body, fontWeight = FontWeight.SemiBold, fontSize = 13.sp, lineHeight = 18.sp),
    labelSmall = TextStyle(fontFamily = Body, fontWeight = FontWeight.Bold, fontSize = 12.sp, lineHeight = 16.sp),
)

val BhejaShapes = Shapes(
    extraSmall = RoundedCornerShape(4.dp),
    small = RoundedCornerShape(4.dp),
    medium = RoundedCornerShape(6.dp),
    large = RoundedCornerShape(8.dp),
    extraLarge = RoundedCornerShape(8.dp),
)

val LocalBhejaColors = staticCompositionLocalOf { LightBheja }

object Bheja {
    val colors: BhejaColors @Composable get() = LocalBhejaColors.current
}

@Composable
fun BhejaFryTheme(darkTheme: Boolean = isSystemInDarkTheme(), content: @Composable () -> Unit) {
    val scheme = if (darkTheme) DarkScheme else LightScheme
    val view = LocalView.current
    if (!view.isInEditMode) {
        SideEffect {
            val window = (view.context as Activity).window
            window.statusBarColor = Signal.toArgb()          // the station sign runs up behind it
            window.navigationBarColor = scheme.surface.toArgb()
            WindowCompat.getInsetsController(window, view).apply {
                isAppearanceLightStatusBars = true
                isAppearanceLightNavigationBars = !darkTheme
            }
        }
    }
    CompositionLocalProvider(LocalBhejaColors provides if (darkTheme) DarkBheja else LightBheja) {
        MaterialTheme(colorScheme = scheme, typography = BhejaTypography, shapes = BhejaShapes, content = content)
    }
}


/** Signal for text: darker ink on light backgrounds for readability, bright saffron in dark mode. */
@Composable
fun linkText(): Color = if (Bheja.colors.isDark) Signal else CoachBlue
