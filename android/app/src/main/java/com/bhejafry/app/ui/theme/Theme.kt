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
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.view.WindowCompat

// Brand tokens: Brand Kit v1 "The Thinking Pan" (mirrors src/main/resources/static/css/tokens.css)
val Saffron = Color(0xFFFF9200)        // fills, icons, rings, switches
val SaffronStrong = Color(0xFFE07D00)
val SaffronInk = Color(0xFFB35A00)     // saffron for TEXT on light backgrounds (readable contrast)
val Coral = Color(0xFFFF657A)
val Aubergine = Color(0xFF36052E)      // brand ink: headings and text on saffron
val Gold = Color(0xFFF5B301)
val Success = Color(0xFF16A34A)
val Danger = Color(0xFFE11D48)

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
    focus = Color(0xFF0EA5A4), focusSoft = Color(0xFFCCFBF1),
    memory = Color(0xFF7C3AED), memorySoft = Color(0xFFEDE9FE),
    math = Color(0xFF2563EB), mathSoft = Color(0xFFDBEAFE),
    language = Color(0xFFDB2777), languageSoft = Color(0xFFFCE7F3),
    executive = Color(0xFFCA8A04), executiveSoft = Color(0xFFFEF3C7),
    mind = Color(0xFF65A30D), mindSoft = Color(0xFFECFCCB),
    move = Color(0xFFE8475E), moveSoft = Color(0xFFFFE4E8),
    gold = Gold, goldSoft = Color(0xFFFFF4CC),
    success = Success, successSoft = Color(0xFFDCFCE7),
    primarySoft = Color(0xFFFFE9CC),
    isDark = false,
)

private val DarkBheja = LightBheja.copy(
    focusSoft = Color(0xFF0F302F), memorySoft = Color(0xFF2A1E45),
    mathSoft = Color(0xFF182A4A), languageSoft = Color(0xFF3A1830),
    executiveSoft = Color(0xFF3A2E0E), mindSoft = Color(0xFF22320F), moveSoft = Color(0xFF3A1620),
    goldSoft = Color(0xFF3A2F0C), successSoft = Color(0xFF12301F),
    primarySoft = Color(0xFF3D2410),
    isDark = true,
)

private val LightScheme: ColorScheme = lightColorScheme(
    primary = Saffron, onPrimary = Aubergine,
    primaryContainer = Color(0xFFFFE9CC), onPrimaryContainer = Color(0xFF5A2E00),
    secondary = Aubergine, onSecondary = Color.White,
    secondaryContainer = Color(0xFFFFEFE0), onSecondaryContainer = Aubergine,
    tertiary = Coral, onTertiary = Aubergine,
    background = Color(0xFFFFF8EF), onBackground = Aubergine,
    surface = Color(0xFFFFFFFF), onSurface = Aubergine,
    surfaceVariant = Color(0xFFFFEFE0), onSurfaceVariant = Color(0xFF6E5468),
    outline = Color(0xFFEBD3BE), outlineVariant = Color(0xFFF3E3D3),
    error = Danger, onError = Color.White,
    errorContainer = Color(0xFFFFE4E6), onErrorContainer = Color(0xFF7A0A24),
)

private val DarkScheme: ColorScheme = darkColorScheme(
    primary = Color(0xFFFFA42E), onPrimary = Aubergine,
    primaryContainer = Color(0xFF3D2410), onPrimaryContainer = Color(0xFFFFDDB3),
    secondary = Color(0xFFFFEFF6), onSecondary = Aubergine,
    secondaryContainer = Color(0xFF2E1529), onSecondaryContainer = Color(0xFFFFEFF6),
    tertiary = Coral, onTertiary = Aubergine,
    background = Color(0xFF1A0B18), onBackground = Color(0xFFFFEFF6),
    surface = Color(0xFF26121F), onSurface = Color(0xFFFFEFF6),
    surfaceVariant = Color(0xFF2E1529), onSurfaceVariant = Color(0xFFC9AFC2),
    outline = Color(0xFF4F2C47), outlineVariant = Color(0xFF3B1F36),
    error = Color(0xFFFB7185), onError = Color(0xFF3A0010),
    errorContainer = Color(0xFF3A1622), onErrorContainer = Color(0xFFFFD9DF),
)

private val Display = FontFamily.SansSerif

val BhejaTypography = Typography(
    displayLarge = TextStyle(fontFamily = Display, fontWeight = FontWeight.Black, fontSize = 52.sp, lineHeight = 56.sp, letterSpacing = (-1).sp),
    displayMedium = TextStyle(fontFamily = Display, fontWeight = FontWeight.Black, fontSize = 40.sp, lineHeight = 44.sp, letterSpacing = (-0.8).sp),
    displaySmall = TextStyle(fontFamily = Display, fontWeight = FontWeight.ExtraBold, fontSize = 32.sp, lineHeight = 38.sp, letterSpacing = (-0.5).sp),
    headlineLarge = TextStyle(fontFamily = Display, fontWeight = FontWeight.ExtraBold, fontSize = 28.sp, lineHeight = 34.sp, letterSpacing = (-0.4).sp),
    headlineMedium = TextStyle(fontFamily = Display, fontWeight = FontWeight.ExtraBold, fontSize = 24.sp, lineHeight = 30.sp, letterSpacing = (-0.3).sp),
    headlineSmall = TextStyle(fontFamily = Display, fontWeight = FontWeight.Bold, fontSize = 20.sp, lineHeight = 26.sp),
    titleLarge = TextStyle(fontWeight = FontWeight.Bold, fontSize = 20.sp, lineHeight = 26.sp),
    titleMedium = TextStyle(fontWeight = FontWeight.Bold, fontSize = 16.sp, lineHeight = 22.sp),
    titleSmall = TextStyle(fontWeight = FontWeight.SemiBold, fontSize = 14.sp, lineHeight = 20.sp),
    bodyLarge = TextStyle(fontWeight = FontWeight.Normal, fontSize = 16.sp, lineHeight = 24.sp),
    bodyMedium = TextStyle(fontWeight = FontWeight.Normal, fontSize = 14.sp, lineHeight = 20.sp),
    bodySmall = TextStyle(fontWeight = FontWeight.Normal, fontSize = 12.sp, lineHeight = 16.sp),
    labelLarge = TextStyle(fontWeight = FontWeight.Bold, fontSize = 15.sp, lineHeight = 20.sp, letterSpacing = 0.2.sp),
    labelMedium = TextStyle(fontWeight = FontWeight.SemiBold, fontSize = 12.sp, lineHeight = 16.sp, letterSpacing = 0.3.sp),
    labelSmall = TextStyle(fontWeight = FontWeight.Bold, fontSize = 11.sp, lineHeight = 14.sp, letterSpacing = 0.6.sp),
)

val BhejaShapes = Shapes(
    extraSmall = RoundedCornerShape(8.dp),
    small = RoundedCornerShape(10.dp),
    medium = RoundedCornerShape(16.dp),
    large = RoundedCornerShape(24.dp),
    extraLarge = RoundedCornerShape(32.dp),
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
            window.statusBarColor = scheme.background.toArgb()
            window.navigationBarColor = scheme.surface.toArgb()
            WindowCompat.getInsetsController(window, view).apply {
                isAppearanceLightStatusBars = !darkTheme
                isAppearanceLightNavigationBars = !darkTheme
            }
        }
    }
    CompositionLocalProvider(LocalBhejaColors provides if (darkTheme) DarkBheja else LightBheja) {
        MaterialTheme(colorScheme = scheme, typography = BhejaTypography, shapes = BhejaShapes, content = content)
    }
}


/** Saffron for text: darker ink on light backgrounds for readability, bright saffron in dark mode. */
@Composable
fun saffronText(): Color = if (Bheja.colors.isDark) Saffron else SaffronInk
