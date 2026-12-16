# Senior review, 2026-12-16 (whole project, server deployment focus)

Verdict: ready to deploy after item 1. Items 2–5 within the first week. No blocker found. Auth fails closed, all /api routes pass `protect` (media included), SQL parameterized, no client XSS sink, uploads capped after auth, ServeDir traversal-safe, Telegram sender check correct.

| # | Severity | Location | Finding | Fix |
|---|---|---|---|---|
| 1 | High | src/main.rs:18-29, compose.yaml:13-15 | No scheduled or off-host backup; all data and media in one SQLite file in one volume | Host cron: `docker compose exec -T tempo tempo backup /data/snap-$(date +%F).sqlite3`, `docker compose cp` off the volume, rotate, document a restore drill |
| 2 | Medium | src/main.rs:67, Dockerfile:24 | No graceful shutdown; PID 1 ignores SIGTERM, every stop waits 10 s then SIGKILL | `init: true` in compose, `with_graceful_shutdown` on SIGTERM |
| 3 | Medium | src/bot.rs:108-111 | Empty TELEGRAM_CHAT_ID fails parse, serve exits, restart loop | Treat empty Telegram vars as unset |
| 4 | Medium | src/server.rs:91-100 | Origin vs Host check: proxy rewriting Host makes every write 403 | README nginx `proxy_set_header Host $http_host;` and Caddy equivalent; optionally trust X-Forwarded-Host from loopback |
| 5 | Medium/low | src/store.rs:450, src/store.rs:411, src/bot.rs:149 | DEFERRED write transactions across web, bot and CLI connections give SQLITE_BUSY_SNAPSHOT 500s | `TransactionBehavior::Immediate` for writes |
| 6 | Low | src/server.rs:105, src/server.rs:272-277 | Token compare not constant-time, weak tokens accepted, no 401 logging or rate limit | ConstantTimeEq, log failed auth, fail2ban at proxy |
| 7 | Low | src/server.rs:265-269 | No CSP or frame-ancestors on static responses | CSP `default-src 'self'; img-src 'self' blob:; media-src blob:; frame-ancestors 'none'`, HSTS at proxy |
| 8 | Low | src/store.rs:312-315, src/store.rs:331-341 | -wal/-shm follow umask; ad hoc migrations | umask 077; `PRAGMA user_version` migrations |
| 9 | Low | Dockerfile, compose.yaml:7 | No healthcheck, unpinned base images, TZ silently Europe/Berlin, no request logging | Unauthenticated /healthz, pin images, require TZ, add request log |
| 10 | Low | web/main.tsx:193-196, src/server.rs:119-121, src/bot.rs:87 | Full item download every 30 s grows with journal size | Later: since=version or date window |
| 11 | Low | src/server.rs:63 | Poisoned mutex leaves server returning 500 without exiting | `unwrap_or_else(PoisonError::into_inner)` or exit on poison |
| 12 | Medium | src/tests.rs:113-145, tests/cli.rs | Untested: correct and wrong Bearer token, Origin/Host mismatch, media auth, concurrent writers, CLI backup/restore | Add these tests |

Accessibility: nothing flagged.
