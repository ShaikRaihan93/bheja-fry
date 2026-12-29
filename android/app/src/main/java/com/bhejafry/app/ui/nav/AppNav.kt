package com.bhejafry.app.ui.nav

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.BarChart
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.PanTool
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.SportsEsports
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.bhejafry.app.container
import com.bhejafry.app.ui.components.StationSign
import com.bhejafry.app.ui.theme.Ink
import com.bhejafry.app.ui.theme.Signal
import com.bhejafry.app.data.AuthState
import com.bhejafry.app.ui.auth.AuthScreen
import com.bhejafry.app.ui.auth.GoalsScreen
import com.bhejafry.app.ui.auth.PhoneAuthScreen
import com.bhejafry.app.ui.components.OfflineBanner
import com.bhejafry.app.ui.games.GamesScreen
import com.bhejafry.app.ui.home.HomeScreen
import com.bhejafry.app.ui.onboarding.OnboardingScreen
import com.bhejafry.app.ui.onboarding.SplashScreen
import com.bhejafry.app.ui.play.PlayScreen
import com.bhejafry.app.ui.premium.PremiumScreen
import com.bhejafry.app.ui.profile.ProfileScreen
import com.bhejafry.app.ui.stats.StatsScreen
import com.bhejafry.app.ui.stats.WeeklyScreen

object Routes {
    const val ARCADE = "arcade"
    const val SPLASH = "splash"
    const val ONBOARDING = "onboarding"
    const val AUTH = "auth"
    const val PHONE = "phone"
    const val GOALS = "goals?edit={edit}"
    const val MAIN = "main"
    const val PLAY = "play/{gameId}?puzzle={puzzle}"
    const val PREMIUM = "premium"
    const val WEEKLY = "weekly"
    const val PUZZLE = "puzzle"

    fun goals(edit: Boolean) = "goals?edit=$edit"
    fun play(gameId: String, puzzle: Boolean = false) = "play/$gameId?puzzle=$puzzle"

    val signedOutRoutes = setOf(ARCADE, SPLASH, ONBOARDING, AUTH, PHONE)
}

@Composable
fun BhejaRoot() {
    val c = LocalContext.current.container
    val nav = rememberNavController()
    val auth by c.session.state.collectAsStateWithLifecycle()

    // Global auth guard: a 401 anywhere logs out -> back to login; un-onboarded users get the goal picker.
    LaunchedEffect(auth) {
        val route = nav.currentDestination?.route ?: return@LaunchedEffect
        when (val s = auth) {
            AuthState.LoggedOut -> if (route !in Routes.signedOutRoutes) {
                nav.navigate(Routes.AUTH) { popUpTo(nav.graph.id) { inclusive = true } }
            }
            is AuthState.LoggedIn -> if (!s.user.onboarded && route == Routes.MAIN) {
                nav.navigate(Routes.goals(false)) { popUpTo(nav.graph.id) { inclusive = true } }
            }
        }
    }

    // Notification tap ("weekly"): open the report once the user is signed in and on the main screen.
    val pendingOpen by c.pendingOpen.collectAsStateWithLifecycle()
    val backStack by nav.currentBackStackEntryAsState()
    LaunchedEffect(pendingOpen, backStack?.destination?.route, auth) {
        if (pendingOpen == null || auth !is AuthState.LoggedIn) return@LaunchedEffect
        if (backStack?.destination?.route != Routes.MAIN) return@LaunchedEffect
        if (pendingOpen == "weekly") nav.navigate(Routes.WEEKLY)
        c.pendingOpen.value = null
    }

    NavHost(navController = nav, startDestination = Routes.ARCADE) {
        composable(Routes.ARCADE) {
            com.bhejafry.app.ui.play.ArcadeScreen(onAccount = {
                val dest = if (c.session.state.value is AuthState.LoggedIn) Routes.MAIN else Routes.AUTH
                nav.navigate(dest) { launchSingleTop = true }
            })
        }
        composable(Routes.SPLASH) {
            SplashScreen(onDone = { dest ->
                nav.navigate(dest) { popUpTo(Routes.SPLASH) { inclusive = true } }
            })
        }
        composable(Routes.ONBOARDING) {
            OnboardingScreen(onFinish = {
                c.settings.onboardingSeen = true
                nav.navigate(Routes.AUTH) { popUpTo(Routes.ONBOARDING) { inclusive = true } }
            })
        }
        composable(Routes.AUTH) {
            AuthScreen(
                onAuthenticated = { user ->
                    nav.navigate(if (user.onboarded) Routes.MAIN else Routes.goals(false)) {
                        popUpTo(Routes.AUTH) { inclusive = true }
                    }
                },
                onPhone = { nav.navigate(Routes.PHONE) },
            )
        }
        composable(Routes.PHONE) {
            PhoneAuthScreen(
                onAuthenticated = { user ->
                    nav.navigate(if (user.onboarded) Routes.MAIN else Routes.goals(false)) {
                        popUpTo(nav.graph.id) { inclusive = true }
                    }
                },
                onBack = { nav.popBackStack() },
            )
        }
        composable(
            Routes.GOALS,
            arguments = listOf(navArgument("edit") { type = NavType.BoolType; defaultValue = false }),
        ) { entry ->
            val editing = entry.arguments?.getBoolean("edit") ?: false
            GoalsScreen(
                editing = editing,
                onDone = {
                    if (editing) nav.popBackStack()
                    else nav.navigate(Routes.MAIN) { popUpTo(nav.graph.id) { inclusive = true } }
                },
                onBack = { nav.popBackStack() },
            )
        }
        composable(Routes.MAIN) {
            MainScaffold(
                onPlay = { nav.navigate(Routes.play(it)) },
                onPremium = { nav.navigate(Routes.PREMIUM) },
                onEditGoals = { nav.navigate(Routes.goals(true)) },
                onWeekly = { nav.navigate(Routes.WEEKLY) },
                onPuzzle = { nav.navigate(Routes.PUZZLE) },
            )
        }
        composable(Routes.PLAY, arguments = listOf(
            navArgument("gameId") { type = NavType.StringType },
            navArgument("puzzle") { type = NavType.BoolType; defaultValue = false },
        )) { entry ->
            PlayScreen(
                gameId = entry.arguments?.getString("gameId").orEmpty(),
                puzzle = entry.arguments?.getBoolean("puzzle") ?: false,
                onClose = { nav.popBackStack() },
                onPremium = { nav.navigate(Routes.PREMIUM) { popUpTo(Routes.PLAY) { inclusive = true } } },
            )
        }
        composable(Routes.PREMIUM) {
            PremiumScreen(onBack = { nav.popBackStack() })
        }
        composable(Routes.WEEKLY) {
            WeeklyScreen(onBack = { nav.popBackStack() })
        }
        composable(Routes.PUZZLE) {
            com.bhejafry.app.ui.home.PuzzleScreen(onBack = { nav.popBackStack() }, onPlay = { nav.navigate(Routes.play(it, puzzle = true)) })
        }
    }
}

private enum class Tab(val route: String, val label: String, val icon: ImageVector) {
    ARCADE("arcade", "Arcade", Icons.Rounded.SportsEsports),
    HOME("home", "Today", Icons.Rounded.Home),
    GAMES("games", "Games", Icons.Rounded.SportsEsports),
    STATS("stats", "Stats", Icons.Rounded.BarChart),
    EXERCISES("exercises", "Exercises", Icons.Rounded.PanTool),
    PROFILE("profile", "Profile", Icons.Rounded.Person),
}

@Composable
private fun MainScaffold(onPlay: (String) -> Unit, onPremium: () -> Unit, onEditGoals: () -> Unit, onWeekly: () -> Unit, onPuzzle: () -> Unit) {
    val tabs = rememberNavController()
    val offline by LocalContext.current.container.offline.collectAsStateWithLifecycle()
    val current by tabs.currentBackStackEntryAsState()
    val route = current?.destination?.route.orEmpty()

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        bottomBar = {
            NavigationBar(containerColor = MaterialTheme.colorScheme.surface, tonalElevation = 0.dp) {
                Tab.values().forEach { tab ->
                    NavigationBarItem(
                        selected = route.startsWith(tab.route),
                        onClick = { tabs.goTo(tab.route) },
                        icon = { Icon(tab.icon, contentDescription = tab.label) },
                        label = { Text(tab.label, style = MaterialTheme.typography.labelSmall, maxLines = 1, softWrap = false) },
                        colors = NavigationBarItemDefaults.colors(
                            selectedIconColor = Ink,
                            selectedTextColor = MaterialTheme.colorScheme.onSurface,
                            indicatorColor = Signal,
                        ),
                    )
                }
            }
        },
    ) { padding ->
      Column(Modifier.padding(padding)) {
        if (!route.startsWith(Tab.ARCADE.route)) StationSign(onProfile = { tabs.goTo(Tab.PROFILE.route) })
        AnimatedVisibility(visible = offline) { OfflineBanner() }
        NavHost(tabs, startDestination = Tab.HOME.route, modifier = Modifier.weight(1f)) {
            composable(Tab.ARCADE.route) {
                com.bhejafry.app.ui.play.ArcadeScreen(onAccount = { tabs.goTo(Tab.PROFILE.route) })
            }
            composable(Tab.HOME.route) {
                HomeScreen(
                    onPlay = onPlay,
                    onPremium = onPremium,
                    onSeeAll = { cat -> tabs.goTo(if (cat == null) "games" else "games?cat=$cat") },
                    onWeekly = onWeekly,
                    onPuzzle = onPuzzle,
                    onExercises = { tabs.goTo(Tab.EXERCISES.route) },
                )
            }
            composable(
                "games?cat={cat}",
                arguments = listOf(navArgument("cat") { type = NavType.StringType; nullable = true; defaultValue = null }),
            ) { entry ->
                GamesScreen(initialCategory = entry.arguments?.getString("cat"), onPlay = onPlay, onPremium = onPremium)
            }
            composable(Tab.STATS.route) { StatsScreen(onWeekly = onWeekly) }
            composable(Tab.EXERCISES.route) { com.bhejafry.app.ui.games.ExercisesScreen(onPlay = onPlay) }
            composable(Tab.PROFILE.route) { ProfileScreen(onPremium = onPremium, onEditGoals = onEditGoals) }
        }
      }
    }
}

private fun NavHostController.goTo(route: String) {
    navigate(route) {
        popUpTo(graph.findStartDestination().id) { saveState = true }
        launchSingleTop = true
        restoreState = !route.contains("?")
    }
}

