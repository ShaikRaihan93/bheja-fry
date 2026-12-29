import UniformTypeIdentifiers
import WebKit

/// Serves bheja://app/<path> from the bundled web files, and passes /api/ on to the Bheja Fry server.
/// To the page both are one origin, so the web code runs unchanged.
final class AppSchemeHandler: NSObject, WKURLSchemeHandler {
    static let scheme = "bheja"
    static let home = URL(string: "bheja://app/index.html")!

    private let server: URL = {
        let raw = Bundle.main.object(forInfoDictionaryKey: "BhejaServerURL") as? String ?? ""
        return URL(string: raw) ?? URL(string: "http://localhost:9087")!
    }()
    private let files = Bundle.main.resourceURL!.appendingPathComponent("static", isDirectory: true).standardizedFileURL
    private let session: URLSession = {
        let c = URLSessionConfiguration.ephemeral
        c.timeoutIntervalForRequest = 10
        return URLSession(configuration: c)
    }()
    private var running: [ObjectIdentifier: URLSessionDataTask] = [:]   // main thread only

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url, url.host == "app" else { return task.didFailWithError(URLError(.badURL)) }
        if url.path.hasPrefix("/api/") { forward(task, url) } else { serveFile(task, url) }
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {
        running.removeValue(forKey: ObjectIdentifier(task))?.cancel()
    }

    private func serveFile(_ task: WKURLSchemeTask, _ url: URL) {
        let path = url.path.isEmpty || url.path == "/" ? "/index.html" : url.path
        let file = files.appendingPathComponent(path).standardizedFileURL
        guard file.path.hasPrefix(files.path + "/"), let data = try? Data(contentsOf: file) else {
            return reply(task, url, 404, "text/plain", Data())
        }
        reply(task, url, 200, Self.mime(file.pathExtension), data)
    }

    private func forward(_ task: WKURLSchemeTask, _ url: URL) {
        var parts = URLComponents(url: server, resolvingAgainstBaseURL: false)!
        let asked = URLComponents(url: url, resolvingAgainstBaseURL: false)!
        parts.percentEncodedPath = asked.percentEncodedPath
        parts.percentEncodedQuery = asked.percentEncodedQuery
        var request = URLRequest(url: parts.url!)
        request.httpMethod = task.request.httpMethod
        request.httpBody = task.request.httpBody
        for name in ["Content-Type", "Authorization", "Accept"] {
            request.setValue(task.request.value(forHTTPHeaderField: name), forHTTPHeaderField: name)
        }
        let id = ObjectIdentifier(task)
        let call = session.dataTask(with: request) { [weak self] data, response, error in
            DispatchQueue.main.async {
                guard let self, self.running.removeValue(forKey: id) != nil else { return }   // page moved on
                guard error == nil, let http = response as? HTTPURLResponse else {
                    let message = #"{"error":"OFFLINE","message":"Can't reach Bheja Fry. Check your connection and try again."}"#
                    return self.reply(task, url, 503, "application/json", Data(message.utf8))
                }
                var body = data ?? Data()
                if url.path == "/api/auth/config" { body = Self.withoutGoogle(body) }
                self.reply(task, url, http.statusCode, http.value(forHTTPHeaderField: "Content-Type") ?? "application/json", body)
            }
        }
        running[id] = call
        call.resume()
    }

    /// Google refuses its web sign-in button inside apps, so the page is told it isn't available.
    private static func withoutGoogle(_ body: Data) -> Data {
        guard var config = (try? JSONSerialization.jsonObject(with: body)) as? [String: Any] else { return body }
        config["googleClientId"] = NSNull()
        return (try? JSONSerialization.data(withJSONObject: config)) ?? body
    }

    private func reply(_ task: WKURLSchemeTask, _ url: URL, _ status: Int, _ type: String, _ body: Data) {
        let headers = ["Content-Type": type, "Content-Length": "\(body.count)", "Cache-Control": "no-cache"]
        task.didReceive(HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1", headerFields: headers)!)
        task.didReceive(body)
        task.didFinish()
    }

    private static func mime(_ ext: String) -> String {
        switch ext.lowercased() {
        case "html": return "text/html; charset=utf-8"
        case "js", "mjs": return "text/javascript; charset=utf-8"   // ES modules need a JavaScript type
        case "css": return "text/css; charset=utf-8"
        case "json", "webmanifest": return "application/json"
        case "svg": return "image/svg+xml"
        case "woff2": return "font/woff2"
        default: return UTType(filenameExtension: ext)?.preferredMIMEType ?? "application/octet-stream"
        }
    }
}
