import AppKit
import UserNotifications
import WebKit

final class Notifications: NSObject, WKScriptMessageHandler, UNUserNotificationCenterDelegate {
  let center = UNUserNotificationCenter.current()
  let open: (String) -> Void
  var pageReady = false
  var clicked: String?
  var latest: [[String: String]] = []

  init(open: @escaping (String) -> Void) {
    self.open = open
    super.init()
    center.delegate = self
    center.requestAuthorization(options: [.alert, .sound]) { [weak self] granted, error in
      NSLog("Tempo notifications allowed: \(granted) \(error?.localizedDescription ?? "")")
      if granted { DispatchQueue.main.async { self.map { $0.schedule($0.latest) } } }
    }
  }

  func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
    let origin = message.frameInfo.securityOrigin
    guard message.frameInfo.isMainFrame,
      isTempo(scheme: origin.protocol, host: origin.host, port: origin.port),
      let body = message.body as? [String: Any]
    else { return }
    if body["test"] as? Bool == true { return test() }
    guard let reminders = body["reminders"] as? [[String: String]] else { return }
    latest = reminders
    pageReady = true
    schedule(reminders)
    if let id = clicked {
      clicked = nil
      open(id)
    }
  }

  func schedule(_ reminders: [[String: String]]) {
    if reminders.isEmpty && !pageReady { return }
    let requests = reminders.compactMap(request)
    let wanted = Set(requests.map(\.identifier))
    center.getPendingNotificationRequests { pending in
      let stale = pending.map(\.identifier).filter { $0 != "test" && !wanted.contains($0) }
      self.center.removePendingNotificationRequests(withIdentifiers: stale)
      requests.forEach { self.add($0) }
      NSLog("Tempo notifications scheduled: \(requests.count), removed: \(stale.count)")
    }
  }

  func request(_ reminder: [String: String]) -> UNNotificationRequest? {
    guard let id = reminder["id"], let at = reminder["at"], let title = reminder["title"],
      let when = reminderDate(at, zone: reminder["zone"])
    else { return nil }
    return UNNotificationRequest(
      identifier: id + "@" + at, content: content(title, reminder["body"] ?? "", id),
      trigger: UNCalendarNotificationTrigger(dateMatching: when, repeats: false))
  }

  func content(_ title: String, _ body: String, _ id: String) -> UNNotificationContent {
    let content = UNMutableNotificationContent()
    content.title = title
    content.body = body
    content.sound = .default
    content.userInfo = ["id": id]
    return content
  }

  func add(_ request: UNNotificationRequest) {
    center.add(request) { error in
      if let error { NSLog("Tempo notification not added: \(error.localizedDescription)") }
    }
  }

  func test() {
    center.getNotificationSettings { settings in
      if settings.authorizationStatus == .denied {
        DispatchQueue.main.async {
          NSWorkspace.shared.open(
            URL(string: "x-apple.systempreferences:com.apple.Notifications-Settings.extension")!)
        }
        return
      }
      self.add(
        UNNotificationRequest(
          identifier: "test", content: self.content("Tempo", "Notifications work", "test"),
          trigger: UNTimeIntervalNotificationTrigger(timeInterval: 2, repeats: false)))
    }
  }

  func userNotificationCenter(
    _ center: UNUserNotificationCenter, willPresent notification: UNNotification,
    withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void
  ) {
    completionHandler([.banner, .list, .sound])
  }

  func userNotificationCenter(
    _ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
    withCompletionHandler completionHandler: @escaping () -> Void
  ) {
    let id = response.notification.request.content.userInfo["id"] as? String ?? ""
    DispatchQueue.main.async {
      if self.pageReady { self.open(id) } else { self.clicked = id }
      completionHandler()
    }
  }
}
