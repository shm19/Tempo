import Foundation

let tempoURL = URL(string: "http://127.0.0.1:4300/")!

func isTempo(scheme: String?, host: String, port: Int?) -> Bool {
  scheme == tempoURL.scheme && host == tempoURL.host && port == tempoURL.port
}

func reminderDate(_ text: String, zone: String? = nil) -> DateComponents? {
  let parts = text.split(whereSeparator: { "-T:".contains($0) }).map { Int($0) }
  guard parts.count == 5, !parts.contains(nil) else { return nil }
  return DateComponents(
    calendar: Calendar(identifier: .gregorian), timeZone: zone.flatMap(TimeZone.init(identifier:)),
    year: parts[0], month: parts[1], day: parts[2],
    hour: parts[3], minute: parts[4])
}
