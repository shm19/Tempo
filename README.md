# Tempo 1.0.0

[Release notes and upgrade guide](CHANGELOG.md) · [Feature map](docs/feature-map.md) · [Journey review](docs/journeys/review.html) · [Backlog](BACKLOG.md)

A personal task planner, journal and activity log. One Rust process serves the React client and opens a SQLite database. No account or paid API is required for local use.

## Run on this Mac

Open **Start Tempo.command** and visit [Tempo locally](http://127.0.0.1:4300). Leave the Terminal window open. Control-C stops the service. The packaged executable is for Apple Silicon. If the address is already serving your workspace, just open it.

Your data lives in `data/tempo.sqlite3` by default. Images and recordings live inside SQLite. The SQLite database and backups are unencrypted. Protect the containing disk and backups. Local mode trusts users and programs on this computer. Set a long random TEMPO_TOKEN if you share the computer. The browser stores the token in tab session storage. The active countdown and text recognition preference stay in that browser.

## Plan your day

- Press **⌘⇧Enter or Ctrl+Shift+Enter** for Quick Capture. The header beside Filter no longer has a separate Schedule button. Open an existing task and click its date, or edit the date preview while capturing a task.
- Right-click a task for quick date, priority and list changes. Drag between rows or onto a list to move it. After deleting an item, choose **Undo** within 10 seconds to restore the original item and media. Reloading or restarting closes this opportunity.
- Press **⌘F or Ctrl+F** or tap the search icon on touchscreens. Type part of a task, list, habit, journal entry or earlier note title. Use ↑ and ↓ to select, Enter to open and Escape to return.
- Valid editor changes and Settings save automatically. Wait for Saved before quitting. If a write fails, keep the editor open and retry. Quick Capture submits on Enter.
- **Settings → Task defaults** sets the priority, scheduled date and list for Quick Capture, detailed tasks, CLI add and Telegram /add. A selected list, calendar slot or explicit date takes precedence. No date leaves plain tasks unscheduled. A time, deadline or reminder needs a schedule, so Quick Capture uses today if no other date is available.
- Type **Plan QA tomorrow at 3pm for 45m due Friday remind me 10m before**. Press Enter to save or click the preview to adjust. The wand turns English date recognition off. Task duration, start, due date and reminder are separate fields. A relative reminder follows a rescheduled task. Editing a reminder by hand fixes its timestamp.
- Click a task to pin it, add steps, attach media or start a linked focus timer. Calendar offers day, week and month views. Drag on desktop or open the item to edit on any device.
- Set optional questions in Settings → Journal template. Each new day starts with a copy. Write, optionally choose a mood and add photos or voice recordings. Earlier notes remain accessible under Journal. Task descriptions stay with their tasks. Attachments are limited to 20 MiB each, up to 32 per record and 160 MiB of pending uploads per server. Microphone input requires localhost or HTTPS and browser permission.
- Add daily habits and mark completed days. Activity accepts manual entries. In Focus, click the Pomo clock to edit focus and rest lengths (25 and 5 minutes by default). Stopwatch counts up to 24 hours. Switching modes pauses the previous clock without saving a record. Return to its tab and press Continue to resume it. Finish saves whole minutes only, excluding pauses and rest. After a completed Pomodoro, finish it and choose Start rest or Skip rest. Active timers and duration preferences stay in this browser, while saved records go to the server.
- In Insights, select a day to review completed tasks and logged time. Focus time per day includes only saved focus records. Switch to Plan vs actual to include manual activities and task estimates. Older completions without a known date appear on their scheduled day when available. Overlapping manual and focus sessions add together.
- Filter by recorded list or the current priority of a linked task. Priority filters omit unlinked time. Mood and habits always cover all lists. A habit earns one check per scheduled day when the full goal is met. The denominator includes today if scheduled, but today cannot be missed until midnight.
- The app checks for reminders while open. Settings lets you adjust or disable the 22:00 journal prompt. Use Telegram for delivery while the browser is closed. Keep the server running. Use the same timezone on the server and your devices for predictable results.
- Records refresh about every 30 seconds while the page is visible and the editor is closed. If another device edits the same record, see [working through a dropped connection](#working-through-a-dropped-connection).

## Activity check-ins

Activity → Hourly check-in enables an optional in-app reminder for this browser. While Tempo is open, a prompt appears for five minutes at the top of each hour. Log opens an editable entry for the previous hour. Skip or ignore it to leave the log unchanged. Log last hour works at any time without reminders.

## CLI for scheduled agents

Run from this directory or set an absolute TEMPO_DB path. A new path creates a new database. Standard output is JSON for data commands.

```sh
./bin/tempo summary
./bin/tempo summary 2026-12-15
./bin/tempo list task
./bin/tempo add "Review the replay" 2026-12-16 Career
./bin/tempo done 12
./bin/tempo backup data/snapshot-01.sqlite3
```

For a daily agent job use only `summary` by default. It reports dated task counts, focus minutes, activity minutes, habit completion and whether you journaled. A daily summary counts tasks dated that day, while Today also brings forward open tasks. An example prompt is “Compare the last seven daily summaries. Identify one pattern and suggest one experiment. Say when there is too little data.” No AI schedule runs automatically. A process with full CLI access can read all private content. For isolated agents pass only the JSON summary.

`list` accepts task, note, journal, focus, activity, habit or settings. `export` prints item JSON including private text and attachment IDs. It excludes binary media. Use `backup` for a complete online snapshot. Restore by stopping Tempo, choosing a fresh path for the snapshot, and setting TEMPO_DB to that path before restarting. Do not overwrite a live database.

## Telegram

Create a dedicated bot with BotFather, send it a private message and get your positive numeric private chat ID. Supply TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID via the server environment. Keep secrets outside the repository. Restart Tempo. Only that private chat and matching sender can add, list and complete tasks. Telegram sees bot conversations and reminder text. The server uses outbound long polling. Run one poller per bot. `tempo serve` starts it automatically when configured.

```text
/add Review the C2M setup
/list
/list Career
/done 12
```

Bot capture uses literal text and the configured task defaults. Use web capture for date recognition. No real bot credentials are included.

## Build from source

Use Node 22.12+ and Rust stable with rustfmt and Clippy. Linux builds need a C compiler, make, CMake and Perl. With Node 26, set `export NODE_OPTIONS=--no-experimental-webstorage` in your test shell so jsdom supplies browser storage. From the project root run the following.

```sh
npm ci
npm run ci
mkdir -p bin
cp "${CARGO_TARGET_DIR:-target}/release/tempo" bin/tempo
./bin/tempo --version
python3 tests/weekly.py
./bin/tempo serve
```

The standalone CLI server defaults to 127.0.0.1:3000. The Mac launcher uses 4300. For development use `npm run dev:api` and `npm run dev` in separate terminals. Quality gates run with `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`. See docs/architecture/domain-model.md for request formats.

## Host on your server

The included Compose service builds from source and persists SQLite in the tempo_data volume. It listens only on host loopback port 4300. Provide TEMPO_TOKEN as a secret with at least 32 printable non-space ASCII characters. Set TZ to your IANA time zone, such as Europe/Berlin, then run `docker compose up -d --build`. Compose refuses to start without it, because the zone decides completion dates and Telegram reminder times. Keep the same token across restarts. To generate a random value use `openssl rand -hex 32` and store it in a password manager.

Use a private tunnel or an HTTPS reverse proxy to reach it from other devices. Tempo rejects writes whose Origin does not match the Host header, so the proxy must pass the original Host, including any nonstandard port. A proxy that rewrites Host loads the app but every save fails with 403 Cross-origin access denied. Allow at least 20 MiB per upload.

Caddy keeps the Host header and obtains certificates on its own:

```caddyfile
tempo.example.com {
	request_body {
		max_size 25MB
	}
	header Strict-Transport-Security "max-age=31536000"
	reverse_proxy 127.0.0.1:4300
}
```

For nginx, inside the TLS `server` block:

```nginx
client_max_body_size 25m;
add_header Strict-Transport-Security "max-age=31536000" always;
location / {
    proxy_pass http://127.0.0.1:4300;
    proxy_set_header Host $http_host;
}
```

Enter the token in the browser. All devices using this endpoint share one workspace. The app has no multi-user isolation. Do not expose unauthenticated HTTP.

### Backups

The database holds every record and attachment, so keep snapshots on another machine. `scripts/backup.sh` takes a consistent online snapshot with `tempo backup`, copies it out of the volume into TEMPO_BACKUP_DIR, keeps the newest TEMPO_BACKUP_KEEP files (14 by default) and, when TEMPO_BACKUP_REMOTE is set, mirrors that folder with rsync, for example to `user@other-host:tempo-backups/`. Never copy the live volume files directly while Tempo runs. An example root crontab entry for a daily 03:30 snapshot:

```cron
30 3 * * * cd /srv/tempo && TEMPO_BACKUP_DIR=/srv/tempo-backups TEMPO_BACKUP_REMOTE=backup@other-host:tempo-backups/ sh scripts/backup.sh >> /var/log/tempo-backup.log 2>&1
```

Restore drill, once after setup and after upgrades. Replace SNAPSHOT with a file name from the backup folder. The old database and its `-wal` and `-shm` files move to `/data/old-<time>`. Then open Tempo and check that recent records appear.

```sh
docker compose stop tempo
docker compose run --rm --no-deps --user 0 -v /srv/tempo-backups:/restore:ro --entrypoint sh tempo -c 'old=/data/old-$(date +%s) && mkdir "$old" && mv /data/tempo.sqlite3* "$old"/ && cp /restore/SNAPSHOT /data/tempo.sqlite3 && chown -R 10001:10001 /data'
docker compose start tempo
```

Run `python3 tests/backup.py` to test the script with a fake Docker and temporary data.

Run `docker compose exec -T tempo tempo summary` for agent access on the host. To migrate existing records, take a CLI snapshot and copy it into an empty persistent volume before first start, readable and writable by UID 10001. For a native Linux service set TEMPO_DB and TEMPO_WEB to absolute paths, and use TEMPO_BIND to choose the listener. Keep database files outside the web directory.

## Optional weekly review

Run `python3 scripts/weekly.py` from the project directory with Python 3.9+ for a local comparison of the last seven complete days. Set TEMPO_DB to an absolute database path if using a custom location. The default report uses a simple focus-time comparison. Missing logs appear as zero recorded minutes.

For an agent, append `--agent /absolute/path/to/trusted-adapter`. It receives instructions and seven daily summaries as JSON on stdin. Return a JSON object with string fields `comparison` and `change` on stdout. The adapter runs with your user permissions. Only use one you trust. A remote adapter can transmit these totals. No schedule or delivery is enabled by default.

An example personal crontab entry runs on Mondays at 09:00 local time while the machine is awake. Replace both paths and add the agent option at the end if desired. The report stays in a private file.

```cron
0 9 * * 1 umask 077 && cd "/absolute/path/to/Tempo" && /usr/bin/python3 scripts/weekly.py --output "$HOME/tempo-weekly.txt"
```

Run `python3 tests/weekly.py` to exercise the scheduler and a test adapter with temporary data.

## Working through a dropped connection

Keep the editor and browser tab open. Pending edits and newly attached images or recordings stay in memory. When the browser reports it is online again, Tempo retries the pending save. If a request failed while the browser still appeared online, use Retry. When another device has edited the same task or entry, save a separate task or keep the journal draft under Journal → Earlier notes. The other version remains intact.

This covers open editors. Loading the app, navigating away with pending changes, reloading, closing the tab, and quick actions outside the editor require a connection. Wait for Saved before leaving. No offline copy is written to browser storage.

## Private calendar export

In Settings → Calendar export, download Tempo.ics for a one-time import into another calendar. Only open scheduled tasks are included. Event titles are readable by anyone with the file. Dates without times become all-day events. Times float in the importing calendar’s local zone, as Tempo stores wall times without zone IDs. A timed task with an estimate includes that duration. Recurring tasks export their current occurrence only. Each task has a stable ID within the workspace. Some clients duplicate repeated imports, so import into a separate calendar you can replace. No public feed or external writes are enabled.
