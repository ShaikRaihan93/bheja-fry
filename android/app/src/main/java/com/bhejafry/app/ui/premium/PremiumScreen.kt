package com.bhejafry.app.ui.premium

import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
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
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowBack
import androidx.compose.material.icons.rounded.BugReport
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.RadioButtonUnchecked
import androidx.compose.material.icons.rounded.WorkspacePremium
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import com.bhejafry.app.billing.BillingManager
import com.bhejafry.app.data.AuthState
import com.bhejafry.app.data.BillingConfig
import com.bhejafry.app.data.Repository
import com.bhejafry.app.data.Session
import com.bhejafry.app.ui.components.BigButton
import com.bhejafry.app.ui.components.ErrorState
import com.bhejafry.app.ui.components.LoadingState
import com.bhejafry.app.ui.nav.appViewModel
import com.bhejafry.app.ui.theme.Bheja
import com.bhejafry.app.ui.theme.Saffron
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class PremiumUiState(
    val loading: Boolean = true,
    val error: String? = null,
    val config: BillingConfig? = null,
    val selectedPlan: String? = null,
    val devBusy: Boolean = false,
    val devMessage: String? = null,
)

class PremiumViewModel(
    private val repo: Repository,
    val session: Session,
    val billing: BillingManager,
    cachedConfig: BillingConfig?,
    val offline: StateFlow<Boolean>,
) : ViewModel() {
    // Cache-first: plans render offline from the last config; purchases still need internet.
    private val _state = MutableStateFlow(
        PremiumUiState(
            loading = cachedConfig == null,
            config = cachedConfig,
            selectedPlan = cachedConfig?.plans?.firstOrNull { it.id == "yearly" }?.id ?: cachedConfig?.plans?.firstOrNull()?.id,
        )
    )
    val state = _state.asStateFlow()

    init {
        cachedConfig?.let { cfg -> billing.connect(cfg.plans.mapNotNull { it.googleProductId }) }
        load()
    }

    fun load() {
        _state.update { it.copy(loading = it.config == null, error = null) }
        viewModelScope.launch {
            repo.billingConfig()
                .onSuccess { cfg ->
                    val default = cfg.plans.firstOrNull { it.id == "yearly" }?.id ?: cfg.plans.firstOrNull()?.id
                    _state.update { it.copy(loading = false, config = cfg, selectedPlan = it.selectedPlan ?: default) }
                    billing.connect(cfg.plans.mapNotNull { it.googleProductId })
                }
                .onFailure { e -> _state.update { it.copy(loading = false, error = if (it.config == null) e.message else null) } }
            repo.refreshMe()
        }
    }

    fun select(planId: String) = _state.update { it.copy(selectedPlan = planId) }

    fun buy(activity: Activity) {
        val s = _state.value
        val plan = s.config?.plans?.firstOrNull { it.id == s.selectedPlan } ?: return
        val pid = plan.googleProductId
        if (pid.isNullOrBlank()) {
            _state.update { it.copy(devMessage = "This plan has no Google Play product id configured.") }
            return
        }
        billing.launchPurchase(activity, pid)
    }

    fun devActivate() = dev { repo.devActivate(_state.value.selectedPlan ?: "monthly") }
    fun devCancel() = dev { repo.devCancel() }

    private fun dev(block: suspend () -> Result<com.bhejafry.app.data.User>) {
        _state.update { it.copy(devBusy = true, devMessage = null) }
        viewModelScope.launch {
            block()
                .onSuccess { u -> _state.update { it.copy(devBusy = false, devMessage = if (u.premium) "Dev: premium activated." else "Dev: premium cancelled.") } }
                .onFailure { e -> _state.update { it.copy(devBusy = false, devMessage = e.message) } }
        }
    }

    override fun onCleared() { billing.clearMessages() }
}

private tailrec fun Context.findActivity(): Activity? = when (this) {
    is Activity -> this
    is ContextWrapper -> baseContext.findActivity()
    else -> null
}

private val perks = listOf(
    "Every game unlocked, every day" to "Not just today's thali: the whole spread.",
    "Train your weakest skills" to "Pick any game to push your Bheja Map where it needs it.",
    "Deeper levels" to "Climb all 10 levels across every game.",
    "Support an indie desi app" to "Keep the kadhai hot and new games coming.",
)

@Composable
fun PremiumScreen(onBack: () -> Unit) {
    val vm = appViewModel { PremiumViewModel(it.repository, it.session, it.billing, it.cache.data.billingConfig, it.offline) }
    val offline by vm.offline.collectAsStateWithLifecycle()
    val s by vm.state.collectAsStateWithLifecycle()
    val billing by vm.billing.state.collectAsStateWithLifecycle()
    val auth by vm.session.state.collectAsStateWithLifecycle()
    val user = (auth as? AuthState.LoggedIn)?.user
    val activity = LocalContext.current.findActivity()
    val gold = Bheja.colors.gold

    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) {
        Box(
            Modifier
                .fillMaxWidth()
                .background(Brush.verticalGradient(listOf(Color(0xFF2A1B10), Color(0xFF4A2A12))))
                .statusBarsPadding()
                .padding(bottom = 28.dp),
        ) {
            IconButton(onClick = onBack, modifier = Modifier.padding(4.dp)) {
                Icon(Icons.Rounded.ArrowBack, "Back", tint = Color.White)
            }
            Column(
                Modifier.fillMaxWidth().padding(top = 48.dp, start = 24.dp, end = 24.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Box(Modifier.size(84.dp).clip(CircleShape).background(gold.copy(alpha = 0.2f)), contentAlignment = Alignment.Center) {
                    Icon(Icons.Rounded.WorkspacePremium, null, tint = gold, modifier = Modifier.size(52.dp))
                }
                Spacer(Modifier.height(14.dp))
                Text("The full buffet", style = MaterialTheme.typography.displaySmall, color = Color.White)
                Text(
                    if (user?.premium == true) "You're feasting. Enjoy every game." else "Today's thali is free. Premium serves everything.",
                    style = MaterialTheme.typography.bodyLarge, color = Color.White.copy(alpha = 0.85f), textAlign = TextAlign.Center,
                )
            }
        }

        when {
            s.loading && s.config == null -> LoadingState(text = "Laying out the buffet...")
            s.config == null -> ErrorState(
                if (offline) "You're offline. Premium plans need an internet connection." else s.error ?: "Couldn't load plans.",
                onRetry = vm::load,
            )
            else -> {
                val cfg = s.config!!
                Column(
                    Modifier
                        .weight(1f)
                        .verticalScroll(rememberScrollState())
                        .padding(20.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp),
                ) {
                    if (user?.premium == true) {
                        Surface(shape = MaterialTheme.shapes.large, color = Bheja.colors.goldSoft, border = BorderStroke(1.dp, gold)) {
                            Row(Modifier.fillMaxWidth().padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Rounded.CheckCircle, null, tint = gold)
                                Spacer(Modifier.width(10.dp))
                                Text(
                                    "Full buffet unlocked" + (user.premiumUntil?.let { "  ·  renews/ends ${it.take(10)}" } ?: ""),
                                    style = MaterialTheme.typography.titleSmall,
                                )
                            }
                        }
                    }

                    perks.forEach { (t, b) ->
                        Row(verticalAlignment = Alignment.Top) {
                            Icon(Icons.Rounded.CheckCircle, null, tint = Saffron, modifier = Modifier.size(22.dp))
                            Spacer(Modifier.width(10.dp))
                            Column {
                                Text(t, style = MaterialTheme.typography.titleSmall)
                                Text(b, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                        }
                    }

                    if (user?.premium != true) {
                        Spacer(Modifier.height(4.dp))
                        cfg.plans.forEach { plan ->
                            val selected = plan.id == s.selectedPlan
                            val price = vm.billing.priceFor(plan.googleProductId) ?: plan.price
                            Surface(
                                onClick = { vm.select(plan.id) },
                                shape = MaterialTheme.shapes.large,
                                color = if (selected) Bheja.colors.primarySoft else MaterialTheme.colorScheme.surface,
                                border = BorderStroke(if (selected) 2.dp else 1.dp, if (selected) Saffron else MaterialTheme.colorScheme.outlineVariant),
                            ) {
                                Row(Modifier.fillMaxWidth().padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
                                    Icon(
                                        if (selected) Icons.Rounded.CheckCircle else Icons.Rounded.RadioButtonUnchecked, null,
                                        tint = if (selected) Saffron else MaterialTheme.colorScheme.outline,
                                    )
                                    Spacer(Modifier.width(12.dp))
                                    Column(Modifier.weight(1f)) {
                                        Row(verticalAlignment = Alignment.CenterVertically) {
                                            Text(plan.label.ifBlank { plan.id.replaceFirstChar { it.uppercase() } }, style = MaterialTheme.typography.titleMedium)
                                            if (plan.id == "yearly") {
                                                Spacer(Modifier.width(8.dp))
                                                Surface(shape = RoundedCornerShape(50), color = gold) {
                                                    Text("Best value", Modifier.padding(horizontal = 8.dp, vertical = 2.dp), style = MaterialTheme.typography.labelSmall, color = Color(0xFF3A2A00))
                                                }
                                            }
                                        }
                                        if (plan.interval.isNotBlank()) {
                                            Text("Billed every ${plan.interval}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                        }
                                    }
                                    Text(price, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Black)
                                }
                            }
                        }

                        if (offline) Notice("You're offline. Buying Premium needs an internet connection.")
                        else when (billing.available) {
                            false -> Notice("Google Play billing isn't available on this device (no Play Store, or not signed in). You can still enjoy today's free thali.")
                            null -> Notice("Connecting to Google Play...")
                            true -> if (!cfg.googleEnabled) Notice("Play purchases are not enabled on the server yet.")
                        }

                        BigButton(
                            text = "Unlock the full buffet",
                            onClick = { activity?.let(vm::buy) },
                            enabled = !offline && billing.available == true && cfg.googleEnabled && s.selectedPlan != null,
                            loading = billing.busy,
                        )
                        Text(
                            "Subscriptions renew automatically until cancelled in Google Play. Cancel any time.",
                            style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                            textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth(),
                        )
                    }

                    billing.message?.let { Notice(it) }
                    billing.error?.let { Notice(it, error = true) }

                    if (cfg.devMode) {
                        Surface(
                            shape = MaterialTheme.shapes.large,
                            color = MaterialTheme.colorScheme.surfaceVariant,
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                        ) {
                            Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(Icons.Rounded.BugReport, null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
                                    Spacer(Modifier.width(8.dp))
                                    Text("Developer mode", style = MaterialTheme.typography.titleSmall)
                                }
                                Text(
                                    "The server is in devMode: fake a purchase without Google Play.",
                                    style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                    OutlinedButton(onClick = vm::devActivate, enabled = !s.devBusy && !offline, modifier = Modifier.weight(1f)) {
                                        Text("Dev: fake purchase")
                                    }
                                    OutlinedButton(onClick = vm::devCancel, enabled = !s.devBusy && !offline, modifier = Modifier.weight(1f)) {
                                        Text("Dev: cancel")
                                    }
                                }
                                s.devMessage?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
                            }
                        }
                    } else {
                        s.devMessage?.let { Notice(it, error = true) }
                    }
                    Spacer(Modifier.height(12.dp))
                }
            }
        }
    }
    LaunchedEffect(Unit) { vm.billing.clearMessages() }
}

@Composable
private fun Notice(text: String, error: Boolean = false) {
    Surface(
        shape = MaterialTheme.shapes.medium,
        color = if (error) MaterialTheme.colorScheme.errorContainer else MaterialTheme.colorScheme.surfaceVariant,
        modifier = Modifier.fillMaxWidth(),
    ) {
        Row(Modifier.padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Rounded.Info, null, tint = if (error) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(18.dp))
            Spacer(Modifier.width(8.dp))
            Text(text, style = MaterialTheme.typography.bodySmall)
        }
    }
}
