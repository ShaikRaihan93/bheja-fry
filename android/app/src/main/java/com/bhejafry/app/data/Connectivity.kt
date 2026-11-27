package com.bhejafry.app.data

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.util.Log
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/** Tracks whether the device has an internet-capable default network; calls [onRegained] on offline -> online. */
class ConnectivityMonitor(context: Context) {
    private val cm = context.getSystemService(ConnectivityManager::class.java)
    private val _online = MutableStateFlow(currentlyOnline())
    val online: StateFlow<Boolean> = _online.asStateFlow()
    var onRegained: (() -> Unit)? = null

    init {
        try {
            cm.registerDefaultNetworkCallback(object : ConnectivityManager.NetworkCallback() {
                override fun onAvailable(network: Network) = set(true)
                override fun onLost(network: Network) = set(currentlyOnline())
                override fun onCapabilitiesChanged(network: Network, caps: NetworkCapabilities) =
                    set(caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET))
            })
        } catch (e: Exception) {
            Log.w("Connectivity", "NetworkCallback unavailable", e)
        }
    }

    private fun set(value: Boolean) {
        val was = _online.value
        _online.value = value
        if (value && !was) onRegained?.invoke()
    }

    private fun currentlyOnline(): Boolean = try {
        val n = cm.activeNetwork
        n != null && cm.getNetworkCapabilities(n)?.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) == true
    } catch (e: Exception) { true }
}
