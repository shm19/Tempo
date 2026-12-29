import Foundation

@main
enum OriginTests {
  static func main() {
    precondition(isTempo(scheme: "http", host: "127.0.0.1", port: 4300))
    precondition(!isTempo(scheme: "https", host: "127.0.0.1", port: 4300))
    precondition(!isTempo(scheme: "http", host: "localhost", port: 4300))
    precondition(!isTempo(scheme: "http", host: "127.0.0.1", port: 3000))
    precondition(!isTempo(scheme: "http", host: "127.0.0.1", port: nil))
    precondition(!isTempo(scheme: "http", host: "example.com", port: 4300))
    let date = reminderDate("2026-12-30T09:05")!
    precondition(date.year == 2026 && date.month == 12 && date.day == 30)
    precondition(date.hour == 9 && date.minute == 5)
    precondition(date.timeZone == nil)
    let tehran = reminderDate("2026-12-30T09:05", zone: "Asia/Tehran")!
    precondition(tehran.date == ISO8601DateFormatter().date(from: "2026-12-30T05:35:00Z"))
    precondition(reminderDate("2026-12-30") == nil && reminderDate("soon") == nil)
  }
}
