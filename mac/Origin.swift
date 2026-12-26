import Foundation

let tempoURL = URL(string: "http://127.0.0.1:4300/")!

func isTempo(scheme: String?, host: String, port: Int?) -> Bool {
  scheme == tempoURL.scheme && host == tempoURL.host && port == tempoURL.port
}
