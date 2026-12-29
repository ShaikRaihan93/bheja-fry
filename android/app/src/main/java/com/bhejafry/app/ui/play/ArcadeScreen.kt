package com.bhejafry.app.ui.play

import android.annotation.SuppressLint
import android.os.Handler
import android.os.Looper
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.viewinterop.AndroidView
import androidx.webkit.WebViewAssetLoader
import com.bhejafry.app.AppContainer

private class ArcadeBridge(private val openAccount: () -> Unit) {
    private val handler = Handler(Looper.getMainLooper())
    @JavascriptInterface fun account() { handler.post { openAccount() } }
}

/** Fully bundled guest arcade. No network or account required; progress stays in WebView storage. */
@SuppressLint("SetJavaScriptEnabled")
@Composable
fun ArcadeScreen(onAccount: () -> Unit, onBack: () -> Unit = onAccount) {
    val context = LocalContext.current
    val currentAccount = rememberUpdatedState(onAccount)
    val webView = remember {
        val loader = WebViewAssetLoader.Builder()
            .setDomain(AppContainer.ASSET_HOST)
            .addPathHandler("/", WebAssetsHandler(context))
            .build()
        WebView(context).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            setBackgroundColor(android.graphics.Color.rgb(17, 19, 18))
            addJavascriptInterface(ArcadeBridge { currentAccount.value() }, "BhejaArcade")
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                    loader.shouldInterceptRequest(request.url)
                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean =
                    request.url.scheme != "https" || request.url.host != AppContainer.ASSET_HOST
            }
            loadUrl("https://${AppContainer.ASSET_HOST}/arcade.html")
        }
    }
    // Escape follows the same close-round behavior as the web app.
    BackHandler {
        webView.evaluateJavascript("(()=>{const open=!!document.querySelector('dialog')?.open;if(open)document.querySelector('#close-game').click();return open})()") { if (it != "true") onBack() }
    }
    AndroidView(factory = { webView }, modifier = Modifier.fillMaxSize())
    DisposableEffect(webView) { onDispose { webView.stopLoading(); webView.removeJavascriptInterface("BhejaArcade"); webView.destroy() } }
}
