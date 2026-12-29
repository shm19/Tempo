<div align="center">

# Tempo

**A calm, private planner for your whole day: tasks, focus, journal, habits, food, workouts and money in one place.**

Local-first · Runs on your Mac · No account · One SQLite file

[Getting started](#getting-started) · [Features](#features) · [Feature map](docs/feature-map.md) · [Changelog](CHANGELOG.md) · [Backlog](BACKLOG.md)

<br>

<img src="docs/screenshots/today.png" alt="Tempo's Today page: today's tasks beside cards for habits, focus and the journal" width="900">

</div>

## Why Tempo

Most planners want an account, a subscription and your data on their servers. Tempo is one small Rust program that serves a React app and keeps everything in a single SQLite database on your own machine. There is no sign-up, no cloud sync, no analytics and no third-party AI. Your tasks, journal and spending never leave the Mac unless you copy them somewhere yourself.

It is built for one person who wants to plan the day, do focused work, reflect at night and keep an eye on spending without juggling five apps. The look is "Paper": warm paper tones, ink text, terracotta accents and Fraunces headings.

## Features

The sidebar is organised in three groups, and so is this list.

### Plan

| | |
|---|---|
| **Today** | The home page. Overdue and today's tasks with inline add, plus cards for today's habits, focus minutes, the journal and today's spending. Each card opens its full page. |
| **Tasks** | Lists with emoji icons, priorities, checklists, descriptions, attachments, repeats (daily, chosen weekdays, monthly), deadlines and reminders. Drag to reorder or move between lists. A Completed group closes each list. |
| **Smart lists** | Saved filters in the sidebar. Tomorrow and Next 7 days come built in; save any filter (lists, priority, due, sort) as your own. Right-click a list or smart list to rename, move or delete it. |
| **Fast capture** | Type `Plan QA tomorrow at 3pm for 45m due Friday remind me 10m before` and Tempo fills in the fields. Type `~` to pick a list and `!` to pick a priority. ⌥A jumps to the Add task field, ⌘⇧Enter opens Quick Capture, and the Mac app adds global shortcuts from any app: ⌥⌘A for a task and ⌥⌘S for an expense. |
| **Calendar** | Day, week and month views. A line marks the current time, tasks without an hour sit on top of their day, and timed tasks drag and resize. Saved focus sessions show on the grid. |
| **Focus** | Pomodoro and stopwatch, linked to a task. Saved sessions build a focus record you can edit or delete. |
| **Food** | Plan lunch and dinner for the week, log protein and keep recipes with steps. |
| **Workout** | A move library, groups that repeat on chosen weekdays, set logging (weight, band or bodyweight) and monthly progress per exercise. |
| **Insights** | Focus time per day by week, filtered by list or priority, with a per-day breakdown. Below it, mood by journal tag. |

### Reflect

| | |
|---|---|
| **Journal** | One entry per day with an optional template, a mood, `#tags`, photos and voice notes. Earlier standalone notes stay available. |
| **Habits** | Daily or weekly habits, counted goals, streaks and editable history. **Automatic habits** (Daily journal, Workout, Log spending, Eat at home) tick themselves from what you already did. |

### Money

| | |
|---|---|
| **Expenses** | A quiet ledger. Type `lunch 9.80` and press Enter; the category is guessed from keywords. `5 tuna 250 yesterday` also sets the number of items and the day. Month picker, search and a category filter. |
| **Spending** | Overview, By category, Trends, Weekly and By item tabs, including unit-price history for repeat purchases. |
| **Limits** | Optional monthly limits per category. They show on Spending and Limits only and never block or nag. |

### Everywhere

- **Search** with ⌘F across tasks, lists, habits, journal entries and notes.
- **Autosave** and a 10-second **Undo** after every delete.
- **Settings** for task defaults, smart lists, the journal template, focus lengths, reminders, Telegram status and data tools.
- **Shamsi calendar**: switch every displayed date, picker, month and week start to the Solar Hijri calendar. Stored dates stay Gregorian.
- **Calendar export**: download open scheduled tasks as a private `.ics` snapshot.

## Screenshots

All screenshots use invented demo data.

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/tasks.png" alt="Tasks grouped by list with the ~ list picker open"><br><sub><b>Tasks</b>: grouped by list, with the <code>~</code> list picker open</sub></td>
    <td width="50%"><img src="docs/screenshots/calendar.png" alt="Calendar week view"><br><sub><b>Calendar</b>: week view with the current time, tasks and focus sessions</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/focus.png" alt="Focus timer and focus record"><br><sub><b>Focus</b>: Pomodoro timer and session record</sub></td>
    <td><img src="docs/screenshots/insights.png" alt="Insights focus time per day chart"><br><sub><b>Insights</b>: focus time per day and mood by tag</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/journal.png" alt="Journal entry with mood and tags"><br><sub><b>Journal</b>: mood, <code>#tags</code> and entry previews</sub></td>
    <td><img src="docs/screenshots/habits.png" alt="Habits two-week grid with automatic habits"><br><sub><b>Habits</b>: two weeks at a glance, automatic habits below</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/food.png" alt="Food week plan with protein totals"><br><sub><b>Food</b>: the week's meals and protein</sub></td>
    <td><img src="docs/screenshots/workout.png" alt="Workout week with a completed session"><br><sub><b>Workout</b>: weekly plan and set log</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/spending.png" alt="Spending weekly tab stacked by category"><br><sub><b>Spending</b>: one week by category</sub></td>
    <td></td>
  </tr>
</table>

## Feature map

A short version of [docs/feature-map.md](docs/feature-map.md), which lists every behaviour in detail.

| Area | What's there |
|---|---|
| **Capture** | Inline Add task on every list · Quick Capture (⌘⇧Enter) · global ⌥⌘A (task) and ⌥⌘S (expense) in the Mac app · English date, time, duration, deadline and reminder parsing (Shamsi month names too) · `~list` and `!priority` tokens · task defaults in Settings |
| **Tasks** | Lists with icons · priorities · checklists · descriptions and media · daily, weekly and monthly repeats · drag to reorder and move · right-click menu · Completed group · filters as chips · smart lists |
| **Today** | Overdue and today's tasks grouped by list · habit, focus, journal and spending cards |
| **Calendar** | Day, week and month · current-time line · tasks without an hour on top · drag and resize in 5-minute steps · focus sessions on the grid · `.ics` export |
| **Focus and Insights** | Pomodoro and stopwatch · linked tasks · editable session record · focus per day with list and priority filters · per-day breakdown · mood by tag |
| **Food and Workout** | Weekly meal plan · protein log · recipes · move library · weekday groups · set logging · monthly progress |
| **Reflect** | Journal with template, mood, `#tags`, photos and voice · earlier notes · habits with goals, streaks and history · automatic habits |
| **Money** | Expenses with quick add, number of items and keyword categories · Spending tabs · per-category limits |
| **Workspace** | Paper theme · collapsible sidebar sections · ⌘F search · autosave · 10-second Undo · conflict copies · reduced motion support · macOS notifications from the Mac app |
| **Automation** | CLI · daily JSON summary · backups · optional weekly report · Telegram bot |

## Getting started

Tempo targets macOS on Apple Silicon. You need Node 22.12+ and Rust stable (with rustfmt and Clippy).

```sh
git clone https://github.com/shm19/Tempo.git
cd Tempo
npm ci
npm run build
mkdir -p bin
cp "${CARGO_TARGET_DIR:-target}/release/tempo" bin/tempo
```

Then open **Start Tempo.command** (or run it from Terminal) and visit http://127.0.0.1:4300. It serves `web/dist` and stores data in `data/tempo.sqlite3`. Control-C stops it.

You can also run the binary directly. Without `TEMPO_BIND` it listens on 127.0.0.1:3000:

```sh
TEMPO_BIND=127.0.0.1:4300 ./bin/tempo serve
```

### Keep it running with launchd

To have Tempo start at login and restart if it stops, add a LaunchAgent. The Mac app expects the label `com.shayan.tempo`. Replace `/path/to/Tempo` with your clone and save as `~/Library/LaunchAgents/com.shayan.tempo.plist`:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>com.shayan.tempo</string>
  <key>ProgramArguments</key>
  <array><string>/path/to/Tempo/bin/tempo</string><string>serve</string></array>
  <key>WorkingDirectory</key><string>/path/to/Tempo</string>
  <key>EnvironmentVariables</key>
  <dict>
    <key>TEMPO_BIND</key><string>127.0.0.1:4300</string>
    <key>TEMPO_WEB</key><string>/path/to/Tempo/web/dist</string>
    <key>TEMPO_DB</key><string>/path/to/Tempo/data/tempo.sqlite3</string>
  </dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
</dict>
</plist>
```

```sh
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.shayan.tempo.plist
launchctl kickstart -k gui/$(id -u)/com.shayan.tempo
```

The second command restarts the service; use it after replacing `bin/tempo`. A new `npm run build` also replaces `web/dist`, so a page reload picks up client changes.

### Mac app

```sh
mac/build.sh --install
```

This builds a small native Swift/WebKit window (only the Xcode command line tools are needed) and copies it to `~/Applications/Tempo.app`. It opens the service on port 4300 and starts it through launchd if it is down. It adds native sidebar controls and menus, a menu bar item with New Task, New Expense and page shortcuts, and two global hotkeys that work from any app: **⌥⌘A** for Quick Capture and **⌥⌘S** for a quick expense. It also sends task, habit and journal reminders as macOS notifications, even with the window closed. The browser version keeps working on the same data.

## CLI

Run from the project directory, or set an absolute `TEMPO_DB`. A new path creates a new database. Data commands print JSON.

```sh
./bin/tempo summary
./bin/tempo summary 2026-12-15
./bin/tempo list task
./bin/tempo add "Review the replay" 2026-12-16 Work
./bin/tempo done 12
./bin/tempo backup data/snapshot-01.sqlite3
./bin/tempo --version
```

- `summary` reports one day's task counts, focus minutes, habit completion and whether you journaled. It holds no private writing, so it is the safest command to hand to an AI agent.
- `list` accepts task, note, journal, focus, habit or settings. `list activity` is read-only access to records from older versions.
- `export` prints item JSON including private text and attachment IDs, without binary media. A process with full CLI access can read everything.
- `scripts/backup-mac.sh install` sets up a daily backup on macOS at 13:00 (or at the next wake) into `~/Tempo Backups`, keeps the newest 30 and shows a notification when it fails. Change the folder or count with `TEMPO_BACKUP_DIR` and `TEMPO_BACKUP_KEEP` when running it by hand.
- `backup` writes a consistent online snapshot. To restore, stop Tempo and point `TEMPO_DB` at a copy of the snapshot. Never overwrite a live database.

`python3 scripts/weekly.py` compares the last seven complete days and suggests one change. Add `--agent /path/to/trusted-adapter` to hand the seven daily summaries to a program you trust. Nothing is scheduled by default.

## Telegram

Optional. Create a bot with BotFather and find your numeric private chat ID. Set `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` in the server environment (never in the repo) and restart; `tempo serve` starts the poller. Only that private chat can use it, and it also delivers reminders while the browser is closed.

```text
/add Buy a birthday card
/list
/list Work
/done 12
```

Bot capture uses the literal text and your task defaults. Telegram sees the bot conversation and reminder text.

## Data and privacy

- Everything lives in `data/tempo.sqlite3` by default, images and recordings included. `data/` is git-ignored and stays on your machine.
- The database and its backups are **not encrypted**. Protect the disk and wherever you keep backups.
- On loopback, Tempo trusts every user and program on the computer. If you share the Mac, set a long random `TEMPO_TOKEN` (`openssl rand -hex 32`). The browser keeps it in tab session storage.
- No remote analytics and no third-party AI. Date recognition runs locally in the browser and can be turned off.
- Writes require an `X-Tempo: 1` header and an `Origin` that matches `Host`, so other websites cannot write to your workspace.
- Open editors survive a dropped connection: pending edits and attachments stay in memory and retry when you are back online. If another device edited the same record, Tempo keeps both versions. See the [changelog](CHANGELOG.md) for upgrade, rollback and verification notes.

<details>
<summary><b>Optional: self-host on your own server</b></summary>

<br>

Tempo is meant to run on your Mac, but `compose.yaml` builds it from source for a server you control. It persists SQLite in the `tempo_data` volume and listens only on host loopback port 4300.

- `TEMPO_TOKEN` is required: at least 32 printable non-space ASCII characters, kept the same across restarts. Set `TZ` to your IANA zone (for example `Europe/Berlin`), then run `docker compose up -d --build`.
- Put it behind a private tunnel or an HTTPS reverse proxy. Never expose unauthenticated HTTP. There is one workspace and no multi-user isolation.
- The proxy must pass the original `Host` header, including any nonstandard port. Otherwise the app loads but every save fails with `403 Cross-origin access denied`. Allow at least 20 MiB per upload.

```caddyfile
tempo.example.com {
	request_body {
		max_size 25MB
	}
	header Strict-Transport-Security "max-age=31536000"
	reverse_proxy 127.0.0.1:4300
}
```

```nginx
client_max_body_size 25m;
add_header Strict-Transport-Security "max-age=31536000" always;
location / {
    proxy_pass http://127.0.0.1:4300;
    proxy_set_header Host $http_host;
}
```

**Backups.** `scripts/backup.sh` takes a snapshot with `tempo backup`, copies it to `TEMPO_BACKUP_DIR`, keeps the newest `TEMPO_BACKUP_KEEP` files (14 by default) and mirrors them with rsync when `TEMPO_BACKUP_REMOTE` is set. Never copy the live volume while Tempo runs.

```cron
30 3 * * * cd /srv/tempo && TEMPO_BACKUP_DIR=/srv/tempo-backups TEMPO_BACKUP_REMOTE=backup@other-host:tempo-backups/ sh scripts/backup.sh >> /var/log/tempo-backup.log 2>&1
```

To restore, stop the service and replace the database with a snapshot (replace `SNAPSHOT`). The old files move to `/data/old-<time>`.

```sh
docker compose stop tempo
docker compose run --rm --no-deps --user 0 -v /srv/tempo-backups:/restore:ro --entrypoint sh tempo -c 'old=/data/old-$(date +%s) && mkdir "$old" && mv /data/tempo.sqlite3* "$old"/ && cp /restore/SNAPSHOT /data/tempo.sqlite3 && chown -R 10001:10001 /data'
docker compose start tempo
```

Use `docker compose exec -T tempo tempo summary` for agent access on the host. For a native Linux service, set `TEMPO_DB` and `TEMPO_WEB` to absolute paths and choose the listener with `TEMPO_BIND`. Keep database files outside the web directory.

</details>

## Development

```sh
npm run dev:api
npm run dev
npm run ci
```

`dev:api` runs the Rust API on 127.0.0.1:3000 and `dev` runs the Vite client with hot reload. `npm run ci` runs `typecheck`, `lint` (`scripts/check.mjs`, rustfmt and Clippy), `test` (Vitest and cargo test) and `check:build`, which builds into `target/` and never touches the `web/dist` a running server uses. The pre-commit hook runs typecheck, lint and tests; pre-push runs the build. With Node 26, set `NODE_OPTIONS=--no-experimental-webstorage` so jsdom provides browser storage. Linux builds also need a C compiler, make, CMake and Perl.

| Part | Stack |
|---|---|
| Server | Rust, axum, SQLite (rusqlite) |
| Client | React, strict TypeScript, Vite |
| Mac app | Swift, AppKit, WebKit |

Project docs:

- [BACKLOG.md](BACKLOG.md): open work, one row at a time
- [docs/backlog-done.md](docs/backlog-done.md): finished rows, newest first
- [docs/decisions.md](docs/decisions.md): index of product and technical decisions, with the full text per area in docs/decisions/
- [docs/feature-map.md](docs/feature-map.md): every user-facing behaviour
- [docs/architecture/domain-model.md](docs/architecture/domain-model.md): record kinds and request formats
- [CHANGELOG.md](CHANGELOG.md): release notes, upgrade and rollback
