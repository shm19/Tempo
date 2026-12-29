# Tempo backlog

[Finished rows](docs/backlog-done.md) · [Decisions](docs/decisions.md) · [Feature map](docs/feature-map.md) · [Review and rate 18 journeys](docs/journeys/review.html)

Open rows only. When a row is done and checked in the real app, move it to the top of docs/backlog-done.md in the same commit. New rows continue from the highest number in either file.

## Found in reviews, waiting on the owner

- T130 QUEUED · Unticking a completed recurring task leaves the next copy it already spawned, so the task can appear twice (found in the T115 review, existed before). Decide with the owner: remove the spawned copy when it is untouched, or keep both. Tier S · Waiting on owner.
- T241 WAITING ON OWNER · Lists (found in review, not requested): New list accepts "work" beside "Work", and keyboard focus is lost after renaming a list. Tier S · Done: names compared ignoring case, focus returns to the renamed row, tests.
- T242 WAITING ON OWNER · Tasks draws every completed task at once, which slows down as history grows (found in review, not requested). Tier M · Done: only recent completed tasks are drawn until more are asked for, tests.
- T243 WAITING ON OWNER · Editing an expense of one item drops it from the price per item chart (found in review, not requested). Tier S · Done: the count survives an edit, test.
- T244 WAITING ON OWNER · Layout and Calendar leftovers (found in review, not requested): a finished "No time" task disappears from Day and Week, overlapping Week entries clip their titles, Workout names wrap, and Sunday is cut off in Food. Tier M · Done: each checked in the browser.
- T245 WAITING ON OWNER · Code leftovers (found in review, not requested): unused CSS and old buy and order class names, outdated tests/release_mac.py, the unused prettier dependency, and no automatic check that the Swift files compile. Overlaps T96. Tier S · Done: `npm run ci` green.
- T246 WAITING ON OWNER · The daily backups sit on the same Mac as the data (found in review, not requested). Owner decides whether and where a copy is kept elsewhere; the data must stay private (decision 21).

## Outside checks

- T75 BLOCKED · Local simulation passed for capture, listing, completion and a single timed reminder. Live server reported Telegram unconfigured on 2026-12-16. No messages sent. Telegram commands and reminders have automated coverage. With a configured private bot and permission to send, verify capture, list, completion and one timed reminder end to end. Record the result without chat IDs or tokens.
- T92 BUILT · Deployment polish. Rebuild with the dated debian pin is not yet verified: Docker Hub returned 429 Too Many Requests on 2026-12-16; run `docker compose build` once before going live. Unauthenticated `/healthz`, `tempo health` subcommand and compose healthcheck, base images pinned (node 22.21.1, rust 1.100.0, debian bookworm-20261123-slim), json-file log rotation 10m x 3, TZ required, one-line request log (method, path, status, ms; no query; /healthz not logged). Verified 2026-12-16 with a throwaway compose project: healthy after up, `compose stop` in 0.14 s with exit 0. Unauthenticated /healthz with a compose healthcheck, pinned base images, TZ required, request logging. Done: `docker compose up` reports healthy.

## Slimming

- T96 QUEUED · Slim group A: delete the look-only tests and merge duplicate clusters listed in the slim report, remove dead CSS (`.pl-row`, `.moreAt`, `.repeatDays`) and stray exports. Add "no tests of look, no duplicate tests" to CLAUDE.md. Done: `npm run ci` green, ~115 lines fewer.
- T97 QUEUED · Slim group B: gzip and long-lived cache headers for hashed `/assets/*`. Done: Rust header test, app loads in the browser.
- T93 QUEUED · Slim group C (was LATER): conditional `/api/items` poll so an unchanged refresh returns 304. Done: tests that the response equals the full list and changes after web, bot and CLI writes, delete and restore. After T97.
- T98 QUEUED · Slim group D: kind-filtered `items()` uses the `by_kind_date` index. After T93.
- T99 QUEUED · Slim group E: split `Workspace`, `Editor` and `Planner` into smaller components and hooks without behaviour change. Done: tests green, every page checked in the browser.
- T100 WAITING ON OWNER · Slim group F: park the pointer spotlight and magnetic buttons, drop `/api/summary`, and decide Telegram, per the owner's answers. Tag `parked/<feature>` first and record each in docs/decisions.md.

## Parked

- T134 QUEUED · Android app: parked by decision 21 (no public server). Revisit with an own server or a private network such as Tailscale.

## Shared UI rule

Check existing components first. Share controls on their second use or sooner when reuse is planned. Keep styling, accessibility and interactions together. Reuse the action menu for tasks and Journal and the writing pane for Journal and earlier notes.
