@main
enum OriginTests {
  static func main() {
    precondition(isTempo(scheme: "http", host: "127.0.0.1", port: 4300))
    precondition(!isTempo(scheme: "https", host: "127.0.0.1", port: 4300))
    precondition(!isTempo(scheme: "http", host: "localhost", port: 4300))
    precondition(!isTempo(scheme: "http", host: "127.0.0.1", port: 3000))
    precondition(!isTempo(scheme: "http", host: "127.0.0.1", port: nil))
    precondition(!isTempo(scheme: "http", host: "example.com", port: 4300))
  }
}
