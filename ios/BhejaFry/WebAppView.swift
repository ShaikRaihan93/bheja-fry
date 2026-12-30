import AudioToolbox
import AVFoundation
import SwiftUI
import WebKit

/// The whole app is the bundled web app, served from inside the app at bheja://app/.
struct WebAppView: UIViewRepresentable {
    func makeCoordinator() -> NativeBridge { NativeBridge() }

    func makeUIView(context: Context) -> WKWebView {
        // game sounds mix with the user's music and follow the silent switch
        try? AVAudioSession.sharedInstance().setCategory(.ambient)

        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(AppSchemeHandler(), forURLScheme: AppSchemeHandler.scheme)
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.userContentController.addUserScript(
            WKUserScript(source: NativeBridge.script, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        config.userContentController.addScriptMessageHandler(context.coordinator, contentWorld: .page, name: "native")

        let web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = context.coordinator
        web.allowsBackForwardNavigationGestures = true
        web.scrollView.contentInsetAdjustmentBehavior = .never   // the pages leave room for the home bar themselves
        web.isOpaque = false
        web.backgroundColor = UIColor(named: "Background")
        #if DEBUG
        if #available(iOS 16.4, *) { web.isInspectable = true }
        #endif
        context.coordinator.web = web
        web.load(URLRequest(url: AppSchemeHandler.home))
        return web
    }

    func updateUIView(_ web: WKWebView, context: Context) {}
}

/// Fills in what a web page can't do inside an app: share sheet, clipboard, haptics, keep-awake.
final class NativeBridge: NSObject, WKScriptMessageHandlerWithReply, WKNavigationDelegate {
    weak var web: WKWebView?
    private let haptic = UIImpactFeedbackGenerator(style: .light)

    static let script = """
    window.BhejaApp = true;   // turns on offline play (js/offline.js)
    (() => {
      const send = (m) => window.webkit.messageHandlers.native.postMessage(m);
      const put = (k, v) => { try { Object.defineProperty(navigator, k, { value: v, configurable: true }); } catch (_) {} };
      const b64 = (f) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(f); });
      put('vibrate', () => { send({ do: 'haptic' }); return true; });
      put('clipboard', { writeText: (text) => send({ do: 'copy', text: String(text) }) });
      put('canShare', () => true);
      put('share', async ({ text, url, files } = {}) => {
        const list = await Promise.all((files || []).map(async (f) => ({ name: f.name, data: await b64(f) })));
        await send({ do: 'share', text: [text, url].filter(Boolean).join(' '), files: list });
      });
      put('wakeLock', { request: async () => {
        await send({ do: 'awake', on: true });
        return Object.assign(new EventTarget(), { release: () => send({ do: 'awake', on: false }) });
      } });
    })();
    """

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage,
                               replyHandler: @escaping (Any?, String?) -> Void) {
        guard message.frameInfo.request.url?.scheme == AppSchemeHandler.scheme,
              let m = message.body as? [String: Any], let action = m["do"] as? String else { return replyHandler(nil, "Bad message") }
        switch action {
        case "haptic": haptic.impactOccurred()
        case "copy": UIPasteboard.general.string = m["text"] as? String
        case "awake": UIApplication.shared.isIdleTimerDisabled = m["on"] as? Bool ?? false
        case "share": share(text: m["text"] as? String ?? "", files: m["files"] as? [[String: String]] ?? [])
        default: return replyHandler(nil, "Unknown action")
        }
        replyHandler(true, nil)
    }

    private func share(text: String, files: [[String: String]]) {
        var items: [Any] = text.isEmpty ? [] : [text]
        for f in files {
            guard let name = f["name"], let data = f["data"].flatMap({ Data(base64Encoded: $0) }) else { continue }
            let url = FileManager.default.temporaryDirectory.appendingPathComponent((name as NSString).lastPathComponent)
            if (try? data.write(to: url)) != nil { items.append(url) }
        }
        guard !items.isEmpty, let root = web?.window?.rootViewController else { return }
        root.present(UIActivityViewController(activityItems: items, applicationActivities: nil), animated: true)
    }

    // A page change ends any keep-awake; anything outside the app opens in Safari.
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { return decisionHandler(.cancel) }
        if url.scheme == AppSchemeHandler.scheme || url.scheme == "about" { return decisionHandler(.allow) }
        if action.targetFrame?.isMainFrame ?? true, ["https", "http", "mailto", "tel"].contains(url.scheme ?? "") { UIApplication.shared.open(url) }
        decisionHandler(.cancel)
    }

    func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) {
        UIApplication.shared.isIdleTimerDisabled = false
    }

    // iOS may stop the page while the app is in the background
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }

    #if DEBUG && targetEnvironment(simulator)
    /// Simulator checks: SIMCTL_CHILD_BHEJA_CHECK holds JavaScript to run after the first page loads.
    private var checked = false
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard !checked, let js = ProcessInfo.processInfo.environment["BHEJA_CHECK"] else { return }
        checked = true
        webView.callAsyncJavaScript(js, arguments: [:], in: nil, in: .page) { fputs("BHEJA_CHECK \($0)\n", stderr) }
    }
    #endif
}
