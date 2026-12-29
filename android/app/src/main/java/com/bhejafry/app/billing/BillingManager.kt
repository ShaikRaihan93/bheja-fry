package com.bhejafry.app.billing

import android.app.Activity
import android.content.Context
import android.util.Log
import com.android.billingclient.api.AcknowledgePurchaseParams
import com.android.billingclient.api.BillingClient
import com.android.billingclient.api.BillingClientStateListener
import com.android.billingclient.api.BillingFlowParams
import com.android.billingclient.api.BillingResult
import com.android.billingclient.api.ProductDetails
import com.android.billingclient.api.Purchase
import com.android.billingclient.api.PurchasesUpdatedListener
import com.android.billingclient.api.QueryProductDetailsParams
import com.android.billingclient.api.QueryPurchasesParams
import com.android.billingclient.api.acknowledgePurchase
import com.android.billingclient.api.queryProductDetails
import com.android.billingclient.api.queryPurchasesAsync
import com.bhejafry.app.data.Repository
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class BillingState(
    /** null = still connecting, false = Play Billing not available on this device (e.g. emulator without Play Store). */
    val available: Boolean? = null,
    val products: Map<String, ProductDetails> = emptyMap(),
    val busy: Boolean = false,
    val message: String? = null,
    val error: String? = null,
)

/**
 * Google Play Billing (subscriptions). Flow:
 * launch -> onPurchasesUpdated -> POST /api/billing/google/verify -> acknowledge (if not yet) -> user refreshed.
 */
class BillingManager(
    context: Context,
    private val repository: Repository,
    private val scope: CoroutineScope,
) : PurchasesUpdatedListener {

    private val _state = MutableStateFlow(BillingState())
    val state: StateFlow<BillingState> = _state.asStateFlow()

    private var productIds: List<String> = emptyList()

    private val client: BillingClient = BillingClient.newBuilder(context.applicationContext)
        .setListener(this)
        .enablePendingPurchases()
        .build()

    fun connect(productIds: List<String>) {
        this.productIds = productIds.filter { it.isNotBlank() }.distinct()
        if (client.isReady) {
            scope.launch { loadProducts(); restorePurchases() }
            return
        }
        _state.update { it.copy(available = null) }
        try {
            client.startConnection(object : BillingClientStateListener {
                override fun onBillingSetupFinished(result: BillingResult) {
                    if (result.responseCode == BillingClient.BillingResponseCode.OK) {
                        _state.update { it.copy(available = true) }
                        scope.launch { loadProducts(); restorePurchases() }
                    } else {
                        Log.w(TAG, "Billing setup failed: ${result.responseCode} ${result.debugMessage}")
                        _state.update { it.copy(available = false) }
                    }
                }

                override fun onBillingServiceDisconnected() {
                    _state.update { it.copy(available = it.available?.let { false }) }
                }
            })
        } catch (e: Exception) {
            Log.w(TAG, "Billing unavailable", e)
            _state.update { it.copy(available = false) }
        }
    }

    private suspend fun loadProducts() {
        if (productIds.isEmpty()) return
        val params = QueryProductDetailsParams.newBuilder()
            .setProductList(productIds.map {
                QueryProductDetailsParams.Product.newBuilder()
                    .setProductId(it)
                    .setProductType(BillingClient.ProductType.SUBS)
                    .build()
            })
            .build()
        val result = client.queryProductDetails(params)
        if (result.billingResult.responseCode == BillingClient.BillingResponseCode.OK) {
            val map = result.productDetailsList.orEmpty().associateBy { it.productId }
            _state.update { it.copy(products = map) }
        } else {
            Log.w(TAG, "queryProductDetails: ${result.billingResult.debugMessage}")
        }
    }

    /** Picks up purchases that were made but never verified/acknowledged (app killed mid-flow, pending payments...). */
    private suspend fun restorePurchases() {
        val result = client.queryPurchasesAsync(
            QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.SUBS).build()
        )
        if (result.billingResult.responseCode == BillingClient.BillingResponseCode.OK) {
            result.purchasesList.filter { !it.isAcknowledged }.forEach { handlePurchase(it) }
        }
    }

    /** Formatted Play price for the first offer's last pricing phase (the recurring price), if Play knows the product. */
    fun priceFor(productId: String?): String? {
        val pd = productId?.let { state.value.products[it] } ?: return null
        return pd.subscriptionOfferDetails?.firstOrNull()
            ?.pricingPhases?.pricingPhaseList?.lastOrNull()?.formattedPrice
    }

    fun launchPurchase(activity: Activity, productId: String) {
        val pd = state.value.products[productId]
        if (state.value.available != true || pd == null) {
            _state.update {
                it.copy(error = if (it.available != true) "Google Play billing isn't available on this device."
                else "This plan isn't available in Google Play yet.")
            }
            return
        }
        val offerToken = pd.subscriptionOfferDetails?.firstOrNull()?.offerToken
        if (offerToken == null) {
            _state.update { it.copy(error = "No subscription offer configured for this plan.") }
            return
        }
        val params = BillingFlowParams.newBuilder()
            .setProductDetailsParamsList(
                listOf(
                    BillingFlowParams.ProductDetailsParams.newBuilder()
                        .setProductDetails(pd)
                        .setOfferToken(offerToken)
                        .build()
                )
            )
            .build()
        _state.update { it.copy(error = null, message = null) }
        val result = client.launchBillingFlow(activity, params)
        if (result.responseCode != BillingClient.BillingResponseCode.OK) {
            _state.update { it.copy(error = "Couldn't start the purchase (${result.responseCode}).") }
        }
    }

    override fun onPurchasesUpdated(result: BillingResult, purchases: MutableList<Purchase>?) {
        when (result.responseCode) {
            BillingClient.BillingResponseCode.OK -> purchases.orEmpty().forEach { p -> scope.launch { handlePurchase(p) } }
            BillingClient.BillingResponseCode.USER_CANCELED ->
                _state.update { it.copy(message = "No worries, the buffet will wait for you.") }
            BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED -> scope.launch { restorePurchases() }
            else -> _state.update { it.copy(error = "Purchase failed: ${result.debugMessage.ifBlank { "code ${result.responseCode}" }}") }
        }
    }

    private suspend fun handlePurchase(purchase: Purchase) {
        when (purchase.purchaseState) {
            Purchase.PurchaseState.PENDING -> {
                _state.update { it.copy(message = "Payment pending. Premium unlocks as soon as Google confirms it.") }
                return
            }
            Purchase.PurchaseState.PURCHASED -> Unit
            else -> return
        }
        val productId = purchase.products.firstOrNull() ?: return
        _state.update { it.copy(busy = true, error = null) }
        repository.verifyGooglePurchase(productId, purchase.purchaseToken)
            .onSuccess { user ->
                // Acknowledge only after our backend accepted it; unacknowledged subs are refunded by Google after 3 days.
                if (!purchase.isAcknowledged) {
                    val ack = client.acknowledgePurchase(
                        AcknowledgePurchaseParams.newBuilder().setPurchaseToken(purchase.purchaseToken).build()
                    )
                    if (ack.responseCode != BillingClient.BillingResponseCode.OK) {
                        Log.w(TAG, "acknowledge failed: ${ack.debugMessage}")
                    }
                }
                _state.update {
                    it.copy(busy = false, message = if (user.premium) "Full buffet unlocked. Khao, khelo, jeeto!" else "Purchase received; premium will activate shortly.")
                }
            }
            .onFailure { e ->
                _state.update { it.copy(busy = false, error = "We couldn't verify the purchase: ${e.message}") }
            }
    }

    fun clearMessages() = _state.update { it.copy(message = null, error = null) }

    private companion object { const val TAG = "BhejaBilling" }
}
