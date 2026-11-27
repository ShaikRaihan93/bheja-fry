package com.bhejafry.app.ui.onboarding

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Insights
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.bhejafry.app.container
import com.bhejafry.app.data.AuthState
import com.bhejafry.app.ui.components.BigButton
import com.bhejafry.app.ui.components.BrandMark
import com.bhejafry.app.ui.components.Category
import com.bhejafry.app.ui.components.IconBadge
import com.bhejafry.app.ui.nav.Routes
import com.bhejafry.app.ui.theme.Saffron
import com.bhejafry.app.ui.theme.SaffronStrong
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Composable
fun SplashScreen(onDone: (String) -> Unit) {
    val c = LocalContext.current.container
    val scale = remember { Animatable(0.6f) }
    LaunchedEffect(Unit) {
        launch { scale.animateTo(1f, spring(dampingRatio = Spring.DampingRatioMediumBouncy, stiffness = Spring.StiffnessLow)) }
        delay(1100)
        val dest = when (val s = c.session.state.value) {
            is AuthState.LoggedIn -> {
                c.sync.requestSync()   // refresh caches in the background; works offline from cache
                if (s.user.onboarded) Routes.MAIN else Routes.goals(false)
            }
            AuthState.LoggedOut -> if (c.settings.onboardingSeen) Routes.AUTH else Routes.ONBOARDING
        }
        onDone(dest)
    }
    Box(
        Modifier
            .fillMaxSize()
            .background(Brush.verticalGradient(listOf(Saffron, SaffronStrong))),
        contentAlignment = Alignment.Center,
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            BrandMark(size = 128.dp, modifier = Modifier.scale(scale.value))
            Spacer(Modifier.height(20.dp))
            Text("Bheja Fry", style = MaterialTheme.typography.displayMedium, color = androidx.compose.ui.graphics.Color.White)
            Text("Roz ka dimaagi tadka", style = MaterialTheme.typography.titleMedium, color = androidx.compose.ui.graphics.Color.White.copy(alpha = 0.85f))
        }
    }
}

private data class Page(val title: String, val body: String, val art: @Composable () -> Unit)

@Composable
fun OnboardingScreen(onFinish: () -> Unit) {
    val pages = listOf(
        Page(
            "A daily tadka for your bheja",
            "Three quick games a day, about five minutes. Sharper focus, memory, maths, words and planning.",
        ) { ThaliArt() },
        Page(
            "Watch your Bheja Map grow",
            "Six skills, five tiers: from Kaccha to Bheja Master. A coach that tells you what's improving, no gyaan overload.",
        ) {
            Box(Modifier.size(220.dp).clip(CircleShape).background(MaterialTheme.colorScheme.primaryContainer), contentAlignment = Alignment.Center) {
                IconBadge(Icons.Rounded.Insights, Saffron, MaterialTheme.colorScheme.surface, size = 120.dp)
            }
        },
        Page(
            "Mind Kitchen for calmer days",
            "Breathers and thought tools for when your bheja is properly fried. Unscored, always free.",
        ) {
            Box(Modifier.size(220.dp).clip(CircleShape).background(Category.MIND.soft), contentAlignment = Alignment.Center) {
                IconBadge(Category.MIND.icon, Category.MIND.color, MaterialTheme.colorScheme.surface, size = 120.dp)
            }
        },
    )
    val pager = rememberPagerState()
    val scope = rememberCoroutineScope()
    val last = pager.currentPage == pages.lastIndex

    Column(
        Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .padding(horizontal = 24.dp, vertical = 16.dp),
    ) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            BrandMark(size = 40.dp)
            if (!last) TextButton(onClick = onFinish) { Text("Skip") }
        }
        HorizontalPager(pageCount = pages.size, state = pager, modifier = Modifier.weight(1f)) { i ->
            val p = pages[i]
            Column(
                Modifier.fillMaxSize(),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center,
            ) {
                p.art()
                Spacer(Modifier.height(40.dp))
                Text(p.title, style = MaterialTheme.typography.headlineLarge, textAlign = TextAlign.Center)
                Spacer(Modifier.height(12.dp))
                Text(
                    p.body, style = MaterialTheme.typography.bodyLarge, textAlign = TextAlign.Center,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }
        Row(Modifier.fillMaxWidth().padding(vertical = 20.dp), horizontalArrangement = Arrangement.Center) {
            pages.indices.forEach { i ->
                val w by animateDpAsState(if (i == pager.currentPage) 24.dp else 8.dp, tween(250), label = "dot")
                Box(
                    Modifier
                        .padding(horizontal = 4.dp)
                        .height(8.dp)
                        .width(w)
                        .clip(RoundedCornerShape(50))
                        .background(if (i == pager.currentPage) Saffron else MaterialTheme.colorScheme.outline),
                )
            }
        }
        BigButton(
            text = if (last) "Let's fry some neurons" else "Next",
            onClick = { if (last) onFinish() else scope.launch { pager.animateScrollToPage(pager.currentPage + 1) } },
        )
    }
}

/** Three category "katoris" on a round plate: today's thali. */
@Composable
private fun ThaliArt() {
    Box(
        Modifier.size(240.dp).clip(CircleShape).background(MaterialTheme.colorScheme.surfaceVariant),
        contentAlignment = Alignment.Center,
    ) {
        Box(Modifier.size(196.dp).clip(CircleShape).background(MaterialTheme.colorScheme.surface))
        IconBadge(Category.FOCUS.icon, Category.FOCUS.color, Category.FOCUS.soft, size = 72.dp, modifier = Modifier.offset(y = (-52).dp))
        IconBadge(Category.MEMORY.icon, Category.MEMORY.color, Category.MEMORY.soft, size = 72.dp, modifier = Modifier.offset(x = (-48).dp, y = 34.dp))
        IconBadge(Category.MATH.icon, Category.MATH.color, Category.MATH.soft, size = 72.dp, modifier = Modifier.offset(x = 48.dp, y = 34.dp))
    }
}

