// Docsmith for Mac.
// A native window around the same Docsmith pages the Android app uses (web/), plus a bridge so the
// Assistant is answered by the Mac's own on-device model (Apple's Foundation Models framework).
// The pages are served from inside the app and are blocked from the internet; only the update check
// (this file) talks to the network.

import Cocoa
import WebKit
import UniformTypeIdentifiers
#if canImport(FoundationModels)
import FoundationModels
#endif

let appVersion = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "1.0"
let versionCode = Int(Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String ?? "1") ?? 1
let releaseAPI = "https://api.github.com/repos/muhammadaliqader/Docsmith/releases/tags/mac"
let linkPrefix = "https://github.com/muhammadaliqader/"
let origin = "docsmith://app"

// ---------- the Mac's own AI ----------

enum MacAI {
    /// 0 none, 1 Apple Intelligence is switched off, 2 model still downloading, 3 ready. The second value says why.
    static func status() -> (Int, String) {
        #if canImport(FoundationModels)
        if #available(macOS 26.0, *) {
            switch SystemLanguageModel.default.availability {
            case .available:
                return (3, "")
            case .unavailable(let reason):
                switch reason {
                case .appleIntelligenceNotEnabled: return (1, "off")
                case .modelNotReady: return (2, "notready")
                case .deviceNotEligible: return (0, "device")
                @unknown default: return (0, "unknown")
                }
            @unknown default:
                return (0, "unknown")
            }
        }
        return (0, "old")
        #else
        return (0, "sdk")
        #endif
    }

    static func generate(prompt: String, temperature: Double, maxTokens: Int) async throws -> String {
        #if canImport(FoundationModels)
        if #available(macOS 26.0, *) {
            do {
                return try await run(prompt, temperature, maxTokens)
            } catch {
                let what = String(describing: error)
                // The on-device model reads a limited amount at once: keep the instructions at the start
                // and the question at the end, and try once more.
                if what.contains("exceededContextWindowSize"), prompt.count > 6500 {
                    let short = String(prompt.prefix(5200)) + "\n[…]\n" + String(prompt.suffix(900))
                    return try await run(short, temperature, maxTokens)
                }
                throw error
            }
        }
        #endif
        throw NSError(domain: "Docsmith", code: 1, userInfo: [NSLocalizedDescriptionKey: "Apple Intelligence is not available on this Mac"])
    }

    #if canImport(FoundationModels)
    @available(macOS 26.0, *)
    private static func run(_ prompt: String, _ temperature: Double, _ maxTokens: Int) async throws -> String {
        let session = LanguageModelSession(instructions: "You are the assistant inside Docsmith, a document app. Write in plain, clear sentences and do exactly what is asked.")
        let options = GenerationOptions(temperature: temperature, maximumResponseTokens: maxTokens)
        let response = try await session.respond(to: prompt, options: options)
        return response.content
    }
    #endif

    static func friendly(_ error: Error) -> String {
        let what = String(describing: error)
        if what.contains("guardrailViolation") || what.contains("refusal") { return "Apple's assistant declined to answer that" }
        if what.contains("exceededContextWindowSize") { return "That was too much text for the Mac's assistant at once" }
        if what.contains("unsupportedLanguageOrLocale") { return "Apple's assistant does not support that language yet" }
        if what.contains("assetsUnavailable") { return "The Mac is still getting its AI model ready" }
        return "The Mac's assistant could not answer (" + String(what.prefix(160)) + ")"
    }
}

// ---------- the pages, served from inside the app ----------

final class Assets: NSObject, WKURLSchemeHandler {
    let root: URL
    var incoming: [String: URL] = [:]
    init(root: URL) { self.root = root.standardizedFileURL }

    static func mime(_ ext: String) -> String {
        switch ext.lowercased() {
        case "html": return "text/html; charset=utf-8"
        case "js": return "text/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json": return "application/json"
        case "ttf": return "font/ttf"
        case "wasm": return "application/wasm"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "svg": return "image/svg+xml"
        case "pdf": return "application/pdf"
        default:
            return UTType(filenameExtension: ext)?.preferredMIMEType ?? "application/octet-stream"
        }
    }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else {
            task.didFailWithError(NSError(domain: NSURLErrorDomain, code: NSURLErrorBadURL)); return
        }
        var file: URL?
        var path = url.path
        if path.hasPrefix("/__incoming/") {
            file = incoming[String(path.dropFirst("/__incoming/".count))]
        } else {
            if path.isEmpty || path == "/" { path = "/index.html" }
            let f = root.appendingPathComponent(String(path.dropFirst())).standardizedFileURL
            if f.path.hasPrefix(root.path + "/") { file = f }
        }
        guard let f = file, let data = try? Data(contentsOf: f),
              let resp = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: [
                "Content-Type": Assets.mime(f.pathExtension), "Content-Length": String(data.count), "Cache-Control": "no-cache"])
        else {
            task.didFailWithError(NSError(domain: NSURLErrorDomain, code: NSURLErrorFileDoesNotExist)); return
        }
        task.didReceive(resp)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

// What the pages see as window.DocsmithNative on the Mac.
let shim = """
(function () {
  window.__errs = [];
  window.addEventListener('error', function (e) { if (window.__errs.length < 12) window.__errs.push(String(e.message) + ' @' + String(e.filename).split('/').pop() + ':' + e.lineno); });
  window.addEventListener('unhandledrejection', function (e) { if (window.__errs.length < 12) window.__errs.push('rejection: ' + String(e.reason && e.reason.message || e.reason)); });
  var post = function (op, body) { var m = body || {}; m.op = op; window.webkit.messageHandlers.docsmith.postMessage(m); };
  var waits = {}, n = 0;
  window.__macDone = function (id, ok, val) { var w = waits[id]; if (!w) return; delete waits[id]; if (ok) w.res(val); else w.rej(new Error(val || 'failed')); };
  var call = function (op, body) { return new Promise(function (res, rej) { var id = 'm' + (++n); waits[id] = { res: res, rej: rej }; var m = body || {}; m.id = id; post(op, m); }); };
  window.DocsmithNative = {
    mac: true,
    version: function () { return '\(appVersion) for Mac'; },
    versionCode: function () { return \(versionCode); },
    ready: function () { post('ready'); },
    bars: function () {},
    aiStatus: function () { post('aiStatus'); },
    aiGenerate: function (id, prompt, temp, max) { post('aiGenerate', { id: String(id), prompt: String(prompt), temp: Number(temp), max: Number(max) }); },
    aiDownload: function () { post('aiSettings'); },
    checkUpdate: function () { post('checkUpdate'); },
    openLink: function (url) { post('openLink', { url: String(url) }); },
    macSave: function (name, b64) { return call('save', { name: String(name), b64: b64 }); },
    macReveal: function (path) { post('reveal', { path: String(path) }); },
    saveBegin: function () { return ''; }, saveChunk: function () { return false; }, saveEnd: function () { return ''; }, share: function () {}
  };
})();
"""

final class AppDelegate: NSObject, NSApplicationDelegate, WKScriptMessageHandler, WKUIDelegate, WKNavigationDelegate {
    var window: NSWindow!
    var web: WKWebView!
    var assets: Assets!
    var pageReady = false
    var pending: [URL] = []
    var saved = Set<String>()
    let selfTest = ProcessInfo.processInfo.environment["DOCSMITH_SELFTEST"]

    func applicationDidFinishLaunching(_ notification: Notification) {
        let res = Bundle.main.resourceURL ?? URL(fileURLWithPath: ".")
        assets = Assets(root: res.appendingPathComponent("web"))
        buildMenu()

        let cfg = WKWebViewConfiguration()
        cfg.setURLSchemeHandler(assets, forURLScheme: "docsmith")
        let uc = WKUserContentController()
        uc.add(self, name: "docsmith")
        uc.addUserScript(WKUserScript(source: shim, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        cfg.userContentController = uc
        web = WKWebView(frame: NSRect(x: 0, y: 0, width: 1120, height: 780), configuration: cfg)
        web.uiDelegate = self
        web.navigationDelegate = self

        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1120, height: 780),
                          styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        window.title = "Docsmith"
        window.minSize = NSSize(width: 420, height: 620)
        window.contentView = web
        window.center()
        window.setFrameAutosaveName("DocsmithMain")
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)

        // The pages never need the internet: block it for them.
        let rule = #"[{"trigger":{"url-filter":"^https?://"},"action":{"type":"block"}}]"#
        WKContentRuleListStore.default().compileContentRuleList(forIdentifier: "docsmith-offline", encodedContentRuleList: rule) { list, _ in
            DispatchQueue.main.async {
                if let list = list { uc.add(list) }
                self.web.load(URLRequest(url: URL(string: origin + "/index.html")!))
            }
        }
        if selfTest != nil { DispatchQueue.main.asyncAfter(deadline: .now() + 14) { self.runSelfTest() } }
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }

    // Files opened with Docsmith from Finder, or dropped on its icon.
    func application(_ application: NSApplication, open urls: [URL]) {
        for u in urls where u.isFileURL { if pageReady { sendIncoming(u) } else { pending.append(u) } }
    }

    func sendIncoming(_ file: URL) {
        let token = UUID().uuidString
        assets.incoming[token] = file
        let mime = Assets.mime(file.pathExtension)
        js("window.nativeIncoming", [origin + "/__incoming/" + token, file.lastPathComponent, mime])
    }

    /// Calls a page function with arguments passed as JSON, so no text is ever pasted into code.
    nonisolated func js(_ fn: String, _ args: [Any]) {
        guard let data = try? JSONSerialization.data(withJSONObject: args), let text = String(data: data, encoding: .utf8) else { return }
        let inner = String(text.dropFirst().dropLast())
        DispatchQueue.main.async { self.web.evaluateJavaScript("try{" + fn + "(" + inner + ")}catch(e){}", completionHandler: nil) }
    }

    // ---------- messages from the pages ----------

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let m = message.body as? [String: Any], let op = m["op"] as? String else { return }
        switch op {
        case "ready":
            pageReady = true
            let files = pending; pending = []
            for f in files { sendIncoming(f) }
        case "aiStatus":
            let (code, why) = MacAI.status()
            DispatchQueue.main.async {
                self.web.evaluateJavaScript("window.__macAIWhy=" + self.quote(why) + ";", completionHandler: nil)
                self.js("window.__dsAI.status", [code])
            }
        case "aiGenerate":
            let id = m["id"] as? String ?? "", prompt = m["prompt"] as? String ?? ""
            let temp = (m["temp"] as? NSNumber)?.doubleValue ?? 0.3
            let maxTokens = max(64, min((m["max"] as? NSNumber)?.intValue ?? 512, 2000))
            Task {
                do {
                    let text = try await MacAI.generate(prompt: prompt, temperature: temp, maxTokens: maxTokens)
                    self.js("window.__dsAI.done", [id, text])
                } catch {
                    self.js("window.__dsAI.fail", [id, MacAI.friendly(error)])
                }
            }
        case "aiSettings":
            let pane = URL(string: "x-apple.systempreferences:com.apple.Siri-Settings.extension")
            if pane == nil || !NSWorkspace.shared.open(pane!) {
                NSWorkspace.shared.open(URL(fileURLWithPath: "/System/Applications/System Settings.app"))
            }
        case "checkUpdate":
            checkUpdate()
        case "openLink":
            if let s = m["url"] as? String, s.lowercased().hasPrefix(linkPrefix), let u = URL(string: s) { NSWorkspace.shared.open(u) }
        case "save":
            save(id: m["id"] as? String ?? "", name: m["name"] as? String ?? "Document.pdf", b64: m["b64"] as? String ?? "")
        case "reveal":
            if let p = m["path"] as? String, saved.contains(p) { NSWorkspace.shared.activateFileViewerSelecting([URL(fileURLWithPath: p)]) }
        default:
            break
        }
    }

    nonisolated func quote(_ s: String) -> String {
        guard let d = try? JSONSerialization.data(withJSONObject: [s]), let t = String(data: d, encoding: .utf8) else { return "\"\"" }
        return String(t.dropFirst().dropLast())
    }

    func save(id: String, name: String, b64: String) {
        guard let data = Data(base64Encoded: b64, options: [.ignoreUnknownCharacters]) else { js("window.__macDone", [id, false, "failed"]); return }
        let panel = NSSavePanel()
        panel.nameFieldStringValue = name
        panel.canCreateDirectories = true
        panel.beginSheetModal(for: window) { result in
            guard result == .OK, let url = panel.url else { self.js("window.__macDone", [id, false, "cancelled"]); return }
            do {
                try data.write(to: url, options: .atomic)
                self.saved.insert(url.path)
                self.js("window.__macDone", [id, true, url.path])
            } catch {
                self.js("window.__macDone", [id, false, "failed"])
            }
        }
    }

    func checkUpdate() {
        guard let url = URL(string: releaseAPI) else { return }
        var req = URLRequest(url: url, timeoutInterval: 12)
        req.setValue("application/vnd.github+json", forHTTPHeaderField: "Accept")
        URLSession.shared.dataTask(with: req) { data, _, _ in
            var latest = -1
            var link = ""
            if let data = data, let o = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
                latest = 0
                if let name = o["name"] as? String, let r = name.range(of: #"1\.(\d+)"#, options: .regularExpression) {
                    latest = Int(name[r].dropFirst(2)) ?? 0
                }
                if let assets = o["assets"] as? [[String: Any]], let first = assets.first, let u = first["browser_download_url"] as? String { link = u }
            }
            self.js("window.nativeUpdate", [latest, versionCode, link])
        }.resume()
    }

    // ---------- web view housekeeping ----------

    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo,
                 completionHandler: @escaping ([URL]?) -> Void) {
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = parameters.allowsMultipleSelection
        panel.canChooseDirectories = false
        panel.beginSheetModal(for: window) { result in completionHandler(result == .OK ? panel.urls : nil) }
    }

    func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo,
                 type: WKMediaCaptureType, decisionHandler: @escaping (WKPermissionDecision) -> Void) {
        decisionHandler(.grant)
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let scheme = navigationAction.request.url?.scheme?.lowercased() ?? ""
        decisionHandler(["docsmith", "about", "blob", "data"].contains(scheme) ? .allow : .cancel)
    }

    @objc func openFromMenu(_ sender: Any?) {
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = true
        panel.canChooseDirectories = false
        panel.beginSheetModal(for: window) { result in
            guard result == .OK else { return }
            for u in panel.urls { if self.pageReady { self.sendIncoming(u) } else { self.pending.append(u) } }
        }
    }

    func buildMenu() {
        let main = NSMenu()
        func add(_ title: String, _ items: [NSMenuItem]) {
            let item = NSMenuItem(), menu = NSMenu(title: title)
            items.forEach { menu.addItem($0) }
            item.submenu = menu
            main.addItem(item)
        }
        func mi(_ title: String, _ action: Selector?, _ key: String, _ mods: NSEvent.ModifierFlags = [.command]) -> NSMenuItem {
            let i = NSMenuItem(title: title, action: action, keyEquivalent: key)
            i.keyEquivalentModifierMask = mods
            return i
        }
        add("Docsmith", [
            mi("About Docsmith", #selector(NSApplication.orderFrontStandardAboutPanel(_:)), ""),
            .separator(),
            mi("Hide Docsmith", #selector(NSApplication.hide(_:)), "h"),
            mi("Hide Others", #selector(NSApplication.hideOtherApplications(_:)), "h", [.command, .option]),
            .separator(),
            mi("Quit Docsmith", #selector(NSApplication.terminate(_:)), "q"),
        ])
        add("File", [
            mi("Open…", #selector(AppDelegate.openFromMenu(_:)), "o"),
            .separator(),
            mi("Close Window", #selector(NSWindow.performClose(_:)), "w"),
        ])
        add("Edit", [
            mi("Undo", Selector(("undo:")), "z"),
            mi("Redo", Selector(("redo:")), "z", [.command, .shift]),
            .separator(),
            mi("Cut", #selector(NSText.cut(_:)), "x"),
            mi("Copy", #selector(NSText.copy(_:)), "c"),
            mi("Paste", #selector(NSText.paste(_:)), "v"),
            mi("Select All", #selector(NSText.selectAll(_:)), "a"),
        ])
        add("Window", [
            mi("Minimize", #selector(NSWindow.performMiniaturize(_:)), "m"),
            mi("Zoom", #selector(NSWindow.performZoom(_:)), ""),
            mi("Enter Full Screen", #selector(NSWindow.toggleFullScreen(_:)), "f", [.command, .control]),
        ])
        NSApp.mainMenu = main
    }

    // ---------- build-time check (only when DOCSMITH_SELFTEST is set) ----------
    // Opens a test file, then writes what the pages report and a picture of the window, and quits.

    func runSelfTest() {
        guard let dir = selfTest else { return }
        if let f = ProcessInfo.processInfo.environment["DOCSMITH_SELFTEST_FILE"] { sendIncoming(URL(fileURLWithPath: f)) }
        DispatchQueue.main.asyncAfter(deadline: .now() + 12) {
            let body = """
            const o = {};
            try {
              o.title = document.title; o.splashGone = !!document.querySelector('#splash.gone'); o.native = !!window.DocsmithNative;
              o.secure = window.isSecureContext; o.ua = navigator.userAgent;
              o.ai = window.DocsmithAI ? await DocsmithAI.status() : 'no-bridge'; o.why = window.__macAIWhy || '';
              o.idb = await new Promise(r => { const q = indexedDB.open('selftest'); q.onsuccess = () => r(true); q.onerror = () => r(false); });
              o.pages = (typeof ED !== 'undefined' && ED.doc) ? ED.doc.pages.length : 0;
              o.canvas = !!document.querySelector('.pg canvas');
              o.settingsVersion = window.DocsmithNative ? DocsmithNative.version() : '';
            } catch (e) { o.fail = String(e); }
            o.errs = window.__errs || [];
            return JSON.stringify(o);
            """
            self.web.callAsyncJavaScript(body, arguments: [:], in: nil, in: .page) { result in
                var text = "{\"fail\":\"no result\"}"
                switch result {
                case .success(let v): text = v as? String ?? text
                case .failure(let e): text = "{\"fail\":" + self.quote(String(describing: e)) + "}"
                }
                try? text.write(toFile: dir + "/selftest.json", atomically: true, encoding: .utf8)
                self.web.takeSnapshot(with: nil) { image, _ in
                    if let image = image, let tiff = image.tiffRepresentation, let rep = NSBitmapImageRep(data: tiff),
                       let png = rep.representation(using: .png, properties: [:]) {
                        try? png.write(to: URL(fileURLWithPath: dir + "/selftest.png"))
                    }
                    NSApp.terminate(nil)
                }
            }
        }
    }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.regular)
app.run()
