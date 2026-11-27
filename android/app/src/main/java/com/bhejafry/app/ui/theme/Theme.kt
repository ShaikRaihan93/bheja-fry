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

// Brand tokens (mirrors src/main/resources/static/css/tokens.css)
val Saffron = Color(0xFFFF6B1A)
val SaffronStrong = Color(0xFFE85A0C)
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
    gold = Gold, goldSoft = Color(0xFFFFF4CC),
    success = Success, successSoft = Color(0xFFDCFCE7),
    primarySoft = Color(0xFFFFE6D5),
    isDark = false,
)

private val DarkBheja = LightBheja.copy(
    focusSoft = Color(0xFF0F302F), memorySoft = Color(0xFF2A1E45),
    mathSoft = Color(0xFF182A4A), languageSoft = Color(0xFF3A1830),
    executiveSoft = Color(0xFF3A2E0E), mindSoft = Color(0xFF22320F),
    goldSoft = Color(0xFF3A2F0C), successSoft = Color(0xFF12301F),
    primarySoft = Color(0xFF3A2416),
    isDark = true,
)

private val LightScheme: ColorScheme = lightColorScheme(
    primary = Saffron, onPrimary = Color.White,
    primaryContainer = Color(0xFFFFE6D5), onPrimaryContainer = Color(0xFF5A2200),
    secondary = Color(0xFF1E1B2E), onSecondary = Color.White,
    secondaryContainer = Color(0xFFFDF1E6), onSecondaryContainer = Color(0xFF1E1B2E),
    tertiary = Gold, onTertiary = Color(0xFF2B1F00),
    background = Color(0xFFFFF8F1), onBackground = Color(0xFF1E1B2E),
    surface = Color(0xFFFFFFFF), onSurface = Color(0xFF1E1B2E),
    surfaceVariant = Color(0xFFFDF1E6), onSurfaceVariant = Color(0xFF6B6680),
    outline = Color(0xFFE3D3C2), outlineVariant = Color(0xFFEFE3D6),
    error = Danger, onError = Color.White,
    errorContainer = Color(0xFFFFE4E6), onErrorContainer = Color(0xFF7A0A24),
)

private val DarkScheme: ColorScheme = darkColorScheme(
    primary = Color(0xFFFF7A2E), onPrimary = Color(0xFF2A1100),
    primaryContainer = Color(0xFF3A2416), onPrimaryContainer = Color(0xFFFFD9C2),
    secondary = Color(0xFFF4F1FA), onSecondary = Color(0xFF14121F),
    secondaryContainer = Color(0xFF272339), onSecondaryContainer = Color(0xFFF4F1FA),
    tertiary = Gold, onTertiary = Color(0xFF2B1F00),
    background = Color(0xFF14121F), onBackground = Color(0xFFF4F1FA),
    surface = Color(0xFF1E1B2E), onSurface = Color(0xFFF4F1FA),
    surfaceVariant = Color(0xFF272339), onSurfaceVariant = Color(0xFFA7A1BC),
    outline = Color(0xFF433D5C), outlineVariant = Color(0xFF332E48),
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
