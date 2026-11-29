package com.bhejafry.app.ui.play

import android.annotation.SuppressLint
import android.graphics.Bitmap
import android.os.Handler
import android.os.Looper
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import androidx.webkit.WebViewAssetLoader
import com.bhejafry.app.AppContainer
import com.bhejafry.app.container
import com.bhejafry.app.data.PlayEngine
import com.bhejafry.app.ui.components.LoadingState

/**
 * JS bridge exposed to play.html as window.BhejaAndroid. Called on a WebView background thread.
 * startGame / finishGame / journalSave / journalList are synchronous and answered from the local cache (offline play).
 */
private class BhejaBridge(
    private val engine: PlayEngine,
    private val onClose: () -> Unit,
    private val onFinished: (String) -> Unit,
    private val onPremium: () -> Unit,
    private val onShare: (String) -> Unit,
) {
    private val main = Handler(Looper.getMainLooper())
    @JavascriptInterface fun startGame(gameId: String?): String = engine.startGame(gameId.orEmpty())
    @JavascriptInterface fun finishGame(sessionId: String?, resultJson: String?): String =
        engine.finishGame(sessionId.orEmpty(), resultJson ?: "{}")
    @JavascriptInterface fun journalSave(kind: String?, dataJson: String?): String = engine.journalSave(kind.orEmpty(), dataJson ?: "{}")
    @JavascriptInterface fun journalList(kind: String?): String = engine.journalList(kind.orEmpty())
    @JavascriptInterface fun puzzleStart(gameId: String?): String = engine.puzzleStart(gameId.orEmpty())
    @JavascriptInterface fun puzzleFinish(sessionId: String?, resultJson: String?): String =
        engine.puzzleFinish(sessionId.orEmpty(), resultJson ?: "{}")
    @JavascriptInterface fun share(text: String?) { val t = text.orEmpty().take(500); main.post { onShare(t) } }
    @JavascriptInterface fun close() { main.post(onClose) }
    @JavascriptInterface fun onFinished(json: String?) { val j = json.orEmpty(); main.post { onFinished(j) } }
    @JavascriptInterface fun openPremium() { main.post(onPremium) }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun PlayScreen(gameId: String, onClose: () -> Unit, onPremium: () -> Unit, puzzle: Boolean = false) {
    val context = LocalContext.current
    val c = context.container
    val url = remember(gameId, puzzle) { c.playUrl(gameId, puzzle) }
    val soundOn = remember { c.settings.soundOn.value }
    var loading by remember { mutableStateOf(true) }
    var failed by remember { mutableStateOf(false) }
    var closed by remember { mutableStateOf(false) }
    val currentClose by rememberUpdatedState(onClose)
    val currentPremium by rememberUpdatedState(onPremium)

    // Guard against double pops (JS close + back press racing).
    val closeOnce: () -> Unit = { if (!closed) { closed = true; currentClose() } }
    val premiumOnce: () -> Unit = { if (!closed) { closed = true; currentPremium() } }

    BackHandler { closeOnce() }

    val webView = remember {
        WebView(context).apply {
            layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            settings.cacheMode = WebSettings.LOAD_DEFAULT
            settings.setSupportZoom(false)
            overScrollMode = WebView.OVER_SCROLL_NEVER
            setBackgroundColor(android.graphics.Color.TRANSPARENT)

            // The web games read localStorage 'bf_muted'; mirror the app's sound setting before any page script runs.
            val soundJs = "try{localStorage.setItem('bf_muted','${if (soundOn) "0" else "1"}')}catch(e){}"
            if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
                WebViewCompat.addDocumentStartJavaScript(this, soundJs, setOf("https://${AppContainer.ASSET_HOST}"))
            }

            val assetLoader = WebViewAssetLoader.Builder()
                .setDomain(AppContainer.ASSET_HOST)
                .addPathHandler("/", WebAssetsHandler(context))
                .build()

            addJavascriptInterface(
                BhejaBridge(
                    engine = c.playEngine,
                    onClose = { closeOnce() },
                    onFinished = { },   // finishGame already updated the cache (screens observe it) and queued a sync
                    onPremium = { premiumOnce() },
                    onShare = { text ->
                        val send = android.content.Intent(android.content.Intent.ACTION_SEND).setType("text/plain")
                            .putExtra(android.content.Intent.EXTRA_TEXT, text)
                        context.startActivity(android.content.Intent.createChooser(send, "Share your puzzle result"))
                    },
                ),
                "BhejaAndroid",
            )
            webChromeClient = WebChromeClient()
            webViewClient = object : WebViewClient() {
                // Keep the bridge on our own bundled pages: never navigate the game WebView elsewhere.
                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean =
                    request.url.host != AppContainer.ASSET_HOST

                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                    assetLoader.shouldInterceptRequest(request.url)

                override fun onPageStarted(view: WebView, url: String?, favicon: Bitmap?) {
                    if (!WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) view.evaluateJavascript(soundJs, null)
                }
                // Show the game as soon as it's drawn; onPageFinished alone waits for every subresource
                override fun onPageCommitVisible(view: WebView, url: String?) { loading = false }
                override fun onPageFinished(view: WebView, url: String?) { loading = false }
                override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                    if (request.isForMainFrame) { failed = true; loading = false }
                }
            }
            loadUrl(url)
        }
    }

    DisposableEffect(Unit) {
        onDispose {
            webView.stopLoading()
            webView.removeJavascriptInterface("BhejaAndroid")
            webView.destroy()
            c.sync.requestSync()   // push anything finished in this game, refresh caches
        }
    }

    Box(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) {
        AndroidView(factory = { webView }, modifier = Modifier.fillMaxSize())
        if (loading) LoadingState(text = "Serving your game...")
        if (failed) {
            Column(
                Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).padding(32.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = androidx.compose.foundation.layout.Arrangement.Center,
            ) {
                Text("Game couldn't load", style = MaterialTheme.typography.headlineSmall)
                Spacer(Modifier.height(6.dp))
                Text(
                    "Something went wrong loading the game files. Please try again.",
                    style = MaterialTheme.typography.bodyMedium, textAlign = TextAlign.Center,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                Spacer(Modifier.height(16.dp))
                Row {
                    OutlinedButton(onClick = closeOnce) { Text("Back") }
                    Spacer(Modifier.width(12.dp))
                    Button(onClick = { failed = false; loading = true; webView.loadUrl(url) }) { Text("Retry") }
                }
            }
        }
    }
}
