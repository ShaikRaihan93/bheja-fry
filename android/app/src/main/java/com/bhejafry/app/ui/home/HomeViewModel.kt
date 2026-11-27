package com.bhejafry.app.ui.home

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.bhejafry.app.data.AuthState
import com.bhejafry.app.data.CacheStore
import com.bhejafry.app.data.Daily
import com.bhejafry.app.data.Game
import com.bhejafry.app.data.OfflineRules
import com.bhejafry.app.data.Session
import com.bhejafry.app.data.SyncManager
import com.bhejafry.app.data.User
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

data class HomeUiState(
    val loading: Boolean = true,
    val error: String? = null,
    val user: User = User(),
    val daily: Daily? = null,
    /** True when we have a catalogue but no picks for today (offline > 7 days). */
    val needsConnection: Boolean = false,
    val insight: String? = null,
    val tier: String? = null,
    val mindGames: List<Game> = emptyList(),
    val syncNotice: String? = null,
)

/**
 * Cache-first: renders whatever is cached (works offline) and refreshes through [SyncManager],
 * which also reloads /api/me so the Bheja Score is never stale.
 */
class HomeViewModel(private val cache: CacheStore, session: Session, private val sync: SyncManager) : ViewModel() {

    val state: StateFlow<HomeUiState> = combine(cache.state, session.state, sync.syncing, sync.lastError) { d, auth, syncing, err ->
        val user = (auth as? AuthState.LoggedIn)?.user ?: d.user ?: User()
        val hasData = d.games.isNotEmpty()
        val daily = OfflineRules.dailyView(d)
        HomeUiState(
            loading = !hasData && syncing,
            error = if (!hasData && !syncing) (err ?: "Connect to the internet once to load your games.") else null,
            user = user,
            daily = daily,
            needsConnection = hasData && daily == null,
            insight = d.stats?.insights?.firstOrNull(),
            tier = d.stats?.tier,
            mindGames = OfflineRules.gamesView(d).filter { it.category == "MIND" },
            syncNotice = d.syncNotice,
        )
    }.stateIn(viewModelScope, SharingStarted.Eagerly, HomeUiState(loading = cache.data.games.isEmpty(), user = session.user ?: User()))

    fun load() { viewModelScope.launch { sync.sync() } }

    fun dismissNotice() { cache.update { it.copy(syncNotice = null) } }
}
