package com.bhejafry.app.ui.components

import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Calculate
import androidx.compose.material.icons.rounded.CenterFocusStrong
import androidx.compose.material.icons.rounded.Extension
import androidx.compose.material.icons.rounded.PanTool
import androidx.compose.material.icons.rounded.Psychology
import androidx.compose.material.icons.rounded.Spa
import androidx.compose.material.icons.rounded.Translate
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import com.bhejafry.app.ui.theme.Bheja

enum class Category(val key: String, val label: String, val tagline: String, val icon: ImageVector) {
    FOCUS("FOCUS", "Focus", "Dhyaan do! Attention & speed", Icons.Rounded.CenterFocusStrong),
    MEMORY("MEMORY", "Memory", "Yaad hai na? Recall & working memory", Icons.Rounded.Psychology),
    MATH("MATH", "Math", "Hisaab-kitaab, fast", Icons.Rounded.Calculate),
    LANGUAGE("LANGUAGE", "Language", "Shabdon ka khel", Icons.Rounded.Translate),
    EXECUTIVE("EXECUTIVE", "Executive", "Plan, switch, solve", Icons.Rounded.Extension),
    MIND("MIND", "Mind Kitchen", "Calm tools for a fried bheja", Icons.Rounded.Spa),
    MOVE("MOVE", "Brain Exercises", "Hand drills, away from the screen", Icons.Rounded.PanTool);

    val color: Color
        @Composable get() = when (this) {
            FOCUS -> Bheja.colors.focus
            MEMORY -> Bheja.colors.memory
            MATH -> Bheja.colors.math
            LANGUAGE -> Bheja.colors.language
            EXECUTIVE -> Bheja.colors.executive
            MIND -> Bheja.colors.mind
            MOVE -> Bheja.colors.move
        }

    val soft: Color
        @Composable get() = when (this) {
            FOCUS -> Bheja.colors.focusSoft
            MEMORY -> Bheja.colors.memorySoft
            MATH -> Bheja.colors.mathSoft
            LANGUAGE -> Bheja.colors.languageSoft
            EXECUTIVE -> Bheja.colors.executiveSoft
            MIND -> Bheja.colors.mindSoft
            MOVE -> Bheja.colors.moveSoft
        }

    companion object {
        /** Goal-pickable (scored) categories. */
        val scored = listOf(FOCUS, MEMORY, MATH, LANGUAGE, EXECUTIVE)
        fun of(key: String?): Category = values().firstOrNull { it.key.equals(key, ignoreCase = true) } ?: FOCUS
    }
}
