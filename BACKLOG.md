# Tempo backlog

[Finished rows](docs/backlog-done.md) · [Decisions](docs/decisions.md) · [Feature map](docs/feature-map.md) · [Review and rate 18 journeys](docs/journeys/review.html)

Open rows only. When a row is done and checked in the real app, move it to the top of docs/backlog-done.md in the same commit. New rows continue from the highest number in either file.

## Found in reviews, waiting on the owner

- T241 WAITING ON OWNER · Lists (found in review, not requested): New list accepts "work" beside "Work", and keyboard focus is lost after renaming a list. Tier S · Done: names compared ignoring case, focus returns to the renamed row, tests.
- T242 WAITING ON OWNER · Tasks draws every completed task at once, which slows down as history grows (found in review, not requested). Tier M · Done: only recent completed tasks are drawn until more are asked for, tests.
- T243 WAITING ON OWNER · Editing an expense of one item drops it from the price per item chart (found in review, not requested). Tier S · Done: the count survives an edit, test.
- T244 WAITING ON OWNER · Layout and Calendar leftovers (found in review, not requested): a finished "No time" task disappears from Day and Week, overlapping Week entries clip their titles, Workout names wrap, and Sunday is cut off in Food. Tier M · Done: each checked in the browser.
- T245 WAITING ON OWNER · Code leftovers (found in review, not requested): unused CSS and old buy and order class names, outdated tests/release_mac.py, the unused prettier dependency, and no automatic check that the Swift files compile. Overlaps T96. Tier S · Done: `npm run ci` green.
- T246 WAITING ON OWNER · The daily backups sit on the same Mac as the data (found in review, not requested). Owner decides whether and where a copy is kept elsewhere; the data must stay private (decision 21).

## Calendar, checklist, undo and selection

From the owner's task "update the calendar for tempo" and message, 2026-12-30.

- T255 IN PROGRESS · Calendar grid: "you should be able to click on half hour block, not one hour"; "the color of the card when moving becomes black"; "if tasks name overlap there is no wrap"; "changing the task start or end time should attach to 15 minutes like magnet"; "its hard to change the estimation or duration of a task by grabbing its edges (when a task is grabbed keep it until the time is changed)". Tier M · Done: tests, each one checked in the browser.
- T256 IN PROGRESS · "estimation does not need to have a set button": the task pane's schedule popup saves as you choose, so it has no OK button. Tier S · Done: test, browser check.
- T257 IN PROGRESS · Checklist: "A single delete should be able to delete an empty check item (specially the last one) today is not possible"; "There is no way to select the checklist items". Tier M · Done: tests, browser check.
- T258 IN PROGRESS · "There is no undo redo button which works on the app as well": undo and redo for changes, additions and deletions, as buttons and ⌘Z. Tier L · Done: tests, browser check, review.
- T259 IN PROGRESS · "I can't also multi select task with shift maybe I want to select all tasks and move them to today or tomorrow or set a default" (read as: set a date): Shift, ⌘ and ⌘A select tasks, with one bar to change them together. Tier L · After T258. Done: tests, browser check, review.

## Always-on server

Plan, costs and order: [cloud-server.md](docs/architecture/cloud-server.md), decision 43. The live data stays on the Mac until T253.

- T247 WAITING ON OWNER · "Google free VM", and "check how to run it on my android phone also": try Tailscale on the phone and Mac for a day, then create the Google account, budget alert and VM and join it to Tailscale. Steps in the plan. Done: the phone and the Mac both reach the server through Tailscale.
- T248 QUEUED · Stay signed in: the access token survives closing a tab, so each device asks once, and signing out still clears it. Tier M · Done: tests, browser check with a token set.
- T249 QUEUED · Server image: build for `linux/amd64` on the Mac, copy it over SSH, run it behind Tailscale Serve with a token and time zone. Covers the rebuild check left in T92. Tier L · After T247. Done: healthy on the server with throwaway data, saving works through the private address, no public port open.
- T250 QUEUED · Android: installable from Chrome with a manifest and icons, the five pages that are 13 px too wide on a phone fixed, and the add field given room. Tier M · Done: installed on the owner's phone; add, tick, edit and an expense checked by touch.
- T251 QUEUED · The Mac app can open the private server address, keeps trusting only that address and the local one, and says so when the server is unreachable. Tier M · After T248. Done: Swift tests, reminders and quick add checked against a throwaway server.
- T252 QUEUED · Daily backup from the server to the Mac, keeping 30, with a notice when it fails. Settles T246, since the data then exists in two places. Tier L · After T249. Done: a backup restored and compared.
- T253 QUEUED · Move the live data to the server and stop the local service. Tier L · After T93, T97 and T248 to T252, and only on the owner's yes that day. Done: every record and attachment compared, opened on the phone and both Macs.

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

- T134 QUEUED · Native Android app: parked. T250 puts the web app on the phone first; revisit only if that is not enough.

## Shared UI rule

Check existing components first. Share controls on their second use or sooner when reuse is planned. Keep styling, accessibility and interactions together. Reuse the action menu for tasks and Journal and the writing pane for Journal and earlier notes.
