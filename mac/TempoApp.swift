import AppKit
import Carbon.HIToolbox
import WebKit

let paper = NSColor(srgbRed: 0xF5 / 255, green: 0xF0 / 255, blue: 0xE6 / 255, alpha: 1)
let fullScreenKey = "TempoFullScreen"
let sidebarItem = NSToolbarItem.Identifier("toggleSidebar")

final class TempoWebView: WKWebView {
  override func cancelOperation(_ sender: Any?) {}
}

final class AppDelegate: NSObject, NSApplicationDelegate, NSToolbarDelegate,
  NSWindowDelegate, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate
{
  var window: NSWindow!
  var web: WKWebView!
  var retries = 0
  var windowClosed = true
  var fullScreenRetries = 0
  var statusItem: NSStatusItem!
  var notifications: Notifications!

  func applicationDidFinishLaunching(_ notification: Notification) {
    let config = WKWebViewConfiguration()
    config.websiteDataStore = .default()
    notifications = Notifications { [weak self] id in self?.openReminder(id) }
    config.userContentController.add(notifications, name: "tempoNotify")
    web = TempoWebView(frame: .zero, configuration: config)
    web.navigationDelegate = self
    web.uiDelegate = self
    web.setValue(false, forKey: "drawsBackground")

    window = NSWindow(
      contentRect: NSRect(x: 0, y: 0, width: 1280, height: 860),
      styleMask: [.titled, .closable, .miniaturizable, .resizable],
      backing: .buffered, defer: false)
    window.title = "Tempo"
    window.isReleasedWhenClosed = false
    window.titleVisibility = .hidden
    window.titlebarAppearsTransparent = true
    window.backgroundColor = paper
    window.appearance = NSAppearance(named: .aqua)
    window.minSize = NSSize(width: 720, height: 520)
    let toolbar = NSToolbar(identifier: "main")
    toolbar.delegate = self
    toolbar.displayMode = .iconOnly
    window.toolbar = toolbar
    window.toolbarStyle = .unifiedCompact
    window.contentView = web
    window.center()
    window.setFrameAutosaveName("TempoMain")
    window.collectionBehavior.insert(.fullScreenPrimary)
    window.delegate = self
    openWindow()

    buildMenu()
    buildStatusItem()
    registerHotKeys()
    web.load(URLRequest(url: tempoURL, cachePolicy: .reloadIgnoringLocalCacheData))
    NSApp.activate(ignoringOtherApps: true)
  }

  func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows: Bool) -> Bool {
    if !hasVisibleWindows { openWindow() }
    return true
  }

  func openWindow() {
    let reopening = windowClosed
    windowClosed = false
    window.makeKeyAndOrderFront(nil)
    if reopening, UserDefaults.standard.bool(forKey: fullScreenKey),
      !window.styleMask.contains(.fullScreen)
    {
      window.toggleFullScreen(nil)
    }
  }

  func window(
    _ window: NSWindow, willUseFullScreenPresentationOptions proposed: NSApplication.PresentationOptions
  ) -> NSApplication.PresentationOptions {
    [.fullScreen, .autoHideMenuBar, .autoHideDock, .autoHideToolbar]
  }

  func windowWillEnterFullScreen(_ notification: Notification) {
    UserDefaults.standard.set(true, forKey: fullScreenKey)
  }

  func windowWillExitFullScreen(_ notification: Notification) {
    if !windowClosed { UserDefaults.standard.set(false, forKey: fullScreenKey) }
  }

  func windowDidEnterFullScreen(_ notification: Notification) { fullScreenRetries = 0 }

  func windowDidFailToEnterFullScreen(_ window: NSWindow) {
    guard fullScreenRetries < 3 else { return }
    fullScreenRetries += 1
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) {
      if !self.windowClosed, !window.styleMask.contains(.fullScreen) { window.toggleFullScreen(nil) }
    }
  }

  func windowWillClose(_ notification: Notification) { windowClosed = true }

  func toolbarAllowedItemIdentifiers(_ toolbar: NSToolbar) -> [NSToolbarItem.Identifier] {
    [sidebarItem, .flexibleSpace]
  }

  func toolbarDefaultItemIdentifiers(_ toolbar: NSToolbar) -> [NSToolbarItem.Identifier] {
    [sidebarItem, .flexibleSpace]
  }

  func toolbar(
    _ toolbar: NSToolbar, itemForItemIdentifier id: NSToolbarItem.Identifier,
    willBeInsertedIntoToolbar flag: Bool
  ) -> NSToolbarItem? {
    guard id == sidebarItem else { return nil }
    let item = NSToolbarItem(itemIdentifier: id)
    item.label = "Sidebar"
    item.toolTip = "Show or hide the sidebar (⌃⌘S)"
    item.image = NSImage(systemSymbolName: "sidebar.leading", accessibilityDescription: "Toggle sidebar")
    item.target = self
    item.action = #selector(toggleSidebar)
    item.isBordered = true
    return item
  }

  func buildStatusItem() {
    statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
    let icon = NSImage(size: NSSize(width: 18, height: 18), flipped: false) { rect in
      let base = NSFont.systemFont(ofSize: 15, weight: .semibold)
      let font = NSFont(descriptor: base.fontDescriptor.withDesign(.serif)!, size: 15)!
      let t = NSAttributedString(string: "T", attributes: [.font: font, .foregroundColor: NSColor.black])
      let size = t.size()
      t.draw(at: NSPoint(x: (rect.width - size.width) / 2 - 2, y: (rect.height - size.height) / 2))
      NSBezierPath(ovalIn: NSRect(x: (rect.width + size.width) / 2 - 1, y: 3.5, width: 3.2, height: 3.2)).fill()
      return true
    }
    icon.isTemplate = true
    statusItem.button?.image = icon
    statusItem.button?.toolTip = "Tempo"
    let menu = NSMenu()
    func add(_ title: String, _ action: Selector, _ page: String? = nil) {
      let i = NSMenuItem(title: title, action: action, keyEquivalent: "")
      i.target = self
      i.representedObject = page
      menu.addItem(i)
    }
    add("Open Tempo", #selector(showWindow))
    add("New Task…  ⌥⌘A", #selector(statusCapture))
    add("New Expense…  ⌥⌘S", #selector(statusExpense))
    menu.addItem(.separator())
    for page in ["Today", "Tasks", "Focus", "Journal", "Habits", "Expenses"] {
      add(page, #selector(statusGo(_:)), page)
    }
    menu.addItem(.separator())
    menu.addItem(NSMenuItem(title: "Quit Tempo", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q"))
    statusItem.menu = menu
  }

  func registerHotKeys() {
    var spec = EventTypeSpec(eventClass: OSType(kEventClassKeyboard), eventKind: UInt32(kEventHotKeyPressed))
    InstallEventHandler(
      GetApplicationEventTarget(),
      { _, event, _ in
        var pressed = EventHotKeyID()
        GetEventParameter(
          event, EventParamName(kEventParamDirectObject), EventParamType(typeEventHotKeyID), nil,
          MemoryLayout<EventHotKeyID>.size, nil, &pressed)
        let isExpense = pressed.id == 2
        DispatchQueue.main.async {
          guard let app = NSApp.delegate as? AppDelegate else { return }
          if isExpense { app.statusExpense() } else { app.statusCapture() }
        }
        return noErr
      }, 1, &spec, nil, nil)
    for (id, key) in [(1, kVK_ANSI_A), (2, kVK_ANSI_S)] {
      var ref: EventHotKeyRef?
      let status = RegisterEventHotKey(
        UInt32(key), UInt32(cmdKey | optionKey),
        EventHotKeyID(signature: OSType(0x544D504F), id: UInt32(id)), GetApplicationEventTarget(), 0, &ref)
      if status != noErr { NSLog("Tempo shortcut \(id) not registered: \(status)") }
    }
  }

  @objc func showWindow() {
    NSApp.activate(ignoringOtherApps: true)
    openWindow()
  }

  @objc func statusCapture() {
    showWindow()
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.2) { self.quickCapture() }
  }

  @objc func statusExpense() {
    showWindow()
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.2) { self.quickExpense() }
  }

  @objc func statusGo(_ sender: NSMenuItem) {
    showWindow()
    goTo(sender)
  }

  @objc func toggleSidebar() {
    run(
      "document.querySelector('#workspaceNav button[aria-label=\"Collapse sidebar\"], #workspaceNav button[aria-label=\"Expand sidebar\"], button[aria-label=\"Collapse sidebar\"], button[aria-label=\"Expand sidebar\"]')?.click()"
    )
  }

  @objc func goTo(_ sender: NSMenuItem) {
    let name = sender.representedObject as! String
    run("document.querySelector('#workspaceNav button[aria-label=\"\(name)\"]')?.click()")
  }

  @objc func search() { key("f", meta: true, shift: false, code: "KeyF") }
  @objc func quickCapture() { key("Enter", meta: true, shift: true, code: "Enter") }
  @objc func quickExpense() { key("s", meta: true, shift: false, code: "KeyS", alt: true) }
  @objc func reload() { web.load(URLRequest(url: tempoURL, cachePolicy: .reloadIgnoringLocalCacheData)) }

  func key(_ key: String, meta: Bool, shift: Bool, code: String, alt: Bool = false) {
    run(
      "window.dispatchEvent(new KeyboardEvent('keydown',{key:'\(key)',code:'\(code)',metaKey:\(meta),shiftKey:\(shift),altKey:\(alt),bubbles:true}))"
    )
  }

  func openReminder(_ id: String) {
    showWindow()
    web.callAsyncJavaScript(
      "window.dispatchEvent(new CustomEvent('tempo-open',{detail:id}))", arguments: ["id": id], in: nil,
      in: .page, completionHandler: nil)
  }

  func run(_ script: String) {
    web.evaluateJavaScript(script, completionHandler: nil)
  }

  func buildMenu() {
    let main = NSMenu()
    func submenu(_ title: String, _ items: [NSMenuItem]) {
      let holder = NSMenuItem()
      let menu = NSMenu(title: title)
      items.forEach(menu.addItem)
      holder.submenu = menu
      main.addItem(holder)
    }
    func item(_ title: String, _ action: Selector?, _ key: String, _ mods: NSEvent.ModifierFlags = .command)
      -> NSMenuItem
    {
      let i = NSMenuItem(title: title, action: action, keyEquivalent: key)
      i.keyEquivalentModifierMask = mods
      return i
    }
    submenu(
      "Tempo",
      [
        item("About Tempo", #selector(NSApplication.orderFrontStandardAboutPanel(_:)), ""),
        .separator(),
        item("Hide Tempo", #selector(NSApplication.hide(_:)), "h"),
        item("Hide Others", #selector(NSApplication.hideOtherApplications(_:)), "h", [.command, .option]),
        item("Show All", #selector(NSApplication.unhideAllApplications(_:)), ""),
        .separator(),
        item("Quit Tempo", #selector(NSApplication.terminate(_:)), "q"),
      ])
    submenu(
      "Edit",
      [
        item("Undo", Selector(("undo:")), "z"),
        item("Redo", Selector(("redo:")), "z", [.command, .shift]),
        .separator(),
        item("Cut", #selector(NSText.cut(_:)), "x"),
        item("Copy", #selector(NSText.copy(_:)), "c"),
        item("Paste", #selector(NSText.paste(_:)), "v"),
        item("Select All", #selector(NSText.selectAll(_:)), "a"),
        .separator(),
        item("Find…", #selector(search), "f"),
        item("Quick Capture", #selector(quickCapture), "\r", [.command, .shift]),
      ])
    submenu(
      "View",
      [
        item("Toggle Sidebar", #selector(toggleSidebar), "s", [.command, .control]),
        item("Reload", #selector(reload), "r"),
        item("Enter Full Screen", #selector(NSWindow.toggleFullScreen(_:)), "f", [.command, .control]),
      ])
    let pages = [
      "Today", "Tasks", "Calendar", "Focus", "Food", "Workout", "Insights", "Journal", "Habits",
    ]
    submenu(
      "Go",
      pages.enumerated().map { index, name in
        let i = item(name, #selector(goTo(_:)), String(index + 1))
        i.representedObject = name
        return i
      } + [
        .separator(),
        {
          let i = item("Expenses", #selector(goTo(_:)), "")
          i.representedObject = "Expenses"
          return i
        }(),
        {
          let i = item("Buying list", #selector(goTo(_:)), "")
          i.representedObject = "Buying list"
          return i
        }(),
        {
          let i = item("Spending", #selector(goTo(_:)), "")
          i.representedObject = "Spending"
          return i
        }(),
        .separator(),
        {
          let i = item("Settings", #selector(goTo(_:)), ",")
          i.representedObject = "Settings"
          return i
        }(),
      ])
    let windowMenu = NSMenu(title: "Window")
    windowMenu.addItem(item("Minimize", #selector(NSWindow.performMiniaturize(_:)), "m"))
    windowMenu.addItem(item("Zoom", #selector(NSWindow.performZoom(_:)), ""))
    windowMenu.addItem(item("Close", #selector(NSWindow.performClose(_:)), "w"))
    let windowHolder = NSMenuItem()
    windowHolder.submenu = windowMenu
    main.addItem(windowHolder)
    NSApp.windowsMenu = windowMenu
    NSApp.mainMenu = main
  }

  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { retries = 0 }

  func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { reloadSoon() }

  func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
    if (error as NSError).code != NSURLErrorCancelled { reloadSoon() }
  }

  func reloadSoon() {
    DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { self.reload() }
  }

  func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
    retries += 1
    if retries == 1 {
      let task = Process()
      task.launchPath = "/bin/launchctl"
      task.arguments = ["kickstart", "gui/\(getuid())/com.shayan.tempo"]
      try? task.run()
    }
    if retries <= 10 {
      reloadSoon()
    } else {
      webView.loadHTMLString(
        "<body style=\"font:15px -apple-system;background:#f5f0e6;color:#2b2620;padding:48px\"><h2>Tempo is not running</h2><p>The Tempo service on port 4300 did not answer. Start it with <code>launchctl kickstart gui/$(id -u)/com.shayan.tempo</code>, then press ⌘R.</p></body>",
        baseURL: nil)
      retries = 0
    }
  }

  func webView(
    _ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
    decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
  ) {
    if action.shouldPerformDownload {
      decisionHandler(.download)
      return
    }
    if let url = action.request.url, let host = url.host,
      !isTempo(scheme: url.scheme, host: host, port: url.port)
    {
      NSWorkspace.shared.open(url)
      decisionHandler(.cancel)
      return
    }
    decisionHandler(.allow)
  }

  func webView(
    _ webView: WKWebView, decidePolicyFor response: WKNavigationResponse,
    decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void
  ) {
    decisionHandler(response.canShowMIMEType ? .allow : .download)
  }

  func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
    download.delegate = self
  }

  func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) {
    download.delegate = self
  }

  func download(
    _ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String,
    completionHandler: @escaping (URL?) -> Void
  ) {
    let folder = FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask)[0]
    var target = folder.appendingPathComponent(suggestedFilename)
    var n = 1
    while FileManager.default.fileExists(atPath: target.path) {
      let base = (suggestedFilename as NSString).deletingPathExtension
      let ext = (suggestedFilename as NSString).pathExtension
      target = folder.appendingPathComponent("\(base) \(n)" + (ext.isEmpty ? "" : ".\(ext)"))
      n += 1
    }
    completionHandler(target)
  }

  func webView(
    _ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
    for action: WKNavigationAction, windowFeatures: WKWindowFeatures
  ) -> WKWebView? {
    if let url = action.request.url { NSWorkspace.shared.open(url) }
    return nil
  }

  func webView(
    _ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters,
    initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void
  ) {
    let panel = NSOpenPanel()
    panel.allowsMultipleSelection = parameters.allowsMultipleSelection
    panel.canChooseDirectories = parameters.allowsDirectories
    panel.beginSheetModal(for: window) { result in
      completionHandler(result == .OK ? panel.urls : nil)
    }
  }

  func webView(
    _ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin,
    initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType,
    decisionHandler: @escaping (WKPermissionDecision) -> Void
  ) {
    let ours = isTempo(scheme: origin.protocol, host: origin.host, port: origin.port)
    decisionHandler(ours && frame.isMainFrame && type == .microphone ? .grant : .deny)
  }

  func webView(
    _ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
    initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void
  ) {
    let alert = NSAlert()
    alert.messageText = message
    alert.beginSheetModal(for: window) { _ in completionHandler() }
  }

  func webView(
    _ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
    initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void
  ) {
    let alert = NSAlert()
    alert.messageText = message
    alert.addButton(withTitle: "OK")
    alert.addButton(withTitle: "Cancel")
    alert.beginSheetModal(for: window) { completionHandler($0 == .alertFirstButtonReturn) }
  }
}

@main
enum Tempo {
  static let delegate = AppDelegate()

  static func main() {
    let app = NSApplication.shared
    app.delegate = delegate
    app.setActivationPolicy(.regular)
    app.run()
  }
}
