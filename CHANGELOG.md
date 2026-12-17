# Unreleased

- Removed the Activity page, the hourly check-in and Insights plan vs actual. Existing activity records are kept.

# Tempo 1.0.0

Released December 16, 2026 · First stable local release · Apple Silicon Mac

## What ships

- **Tasks and Today** support quick capture, date parsing, priorities, recurring work, checklists, attachments, custom lists, filtering and manual ordering. Overdue work stays visible. The redundant Schedule button has been removed from the list header.
- **Calendar** includes day, week and month views. Drag timed tasks to move them, resize their edges and download open scheduled tasks from Settings as an iCalendar snapshot.
- **Journal and habits** support templates, mood, voice and image attachments, custom schedules, reminders and editable history. Earlier notes remain accessible.
- **Focus, Activity and Insights** combine Pomodoro and stopwatch records, optional hourly prompts, manual entries and daily breakdowns.
- **Interaction and recovery** include keyboard search, animated sorting, reduced motion, autosave and a 10-second Undo window. Open editors can retry interrupted work and save conflict copies.
- **Integrations** include the CLI, SQLite backup, optional weekly reports and Telegram commands. See the [user guide](README.md) and [feature map](docs/feature-map.md).

## Install or upgrade

1. For a new installation, extract the Mac ZIP into a writable folder. Open **Start Tempo.command** and visit [Tempo](http://127.0.0.1:4300/).
2. For an existing installation, wait for Saved. From the old installation directory, run `./bin/tempo backup "$HOME/Tempo-before-1.0.0.sqlite3"`. Choose an unused path. Preserve any custom TEMPO_DB setting. Keep the backup private.
3. Stop the old server. Extract the new version into a separate folder. For the default database, copy the backup into the new folder as `data/tempo.sqlite3` before first launch. If using an external database, point TEMPO_DB to a separate copy of the backup instead.
4. Start the new version. Check tasks, journal history and an attachment. Run `./bin/tempo --version` to confirm the installed release. Keep the original workspace until verified.
5. To roll back, stop the new server and reopen the old installation with its untouched database. Back up any newer edits first. The old copy will not contain those edits.

## Limits and verification

- The ZIP contains the program and source. Workspace data, credentials and backups are excluded. SQLite files are unencrypted.
- Pending offline edits require the tab to remain open. Calendar downloads are snapshots. Repeated imports can duplicate events in some clients.
- Telegram commands and reminder timing passed isolated tests. Live delivery remains unverified without a configured private bot. The weekly scheduler and external agent are opt-in.
- Run `npm run ci` for type checks, lint, tests and production builds. Run `python3 tests/weekly.py` after building the CLI as described in the [build guide](README.md#build-from-source). The release targets local Mac use. Self-hosting instructions are in the user guide.

### Release test record

The v1.0.0 build passed 117 web tests and 24 Rust tests. The separate weekly review test ran with a sample agent. The packaged application was extracted into a temporary directory and checked in headless Chrome. Checks covered task capture, the simplified header, search, task scheduling, page navigation, narrow-screen Settings, SQLite backup and restoration, database integrity and attachment bytes.

To repeat the Mac package checks, use a Python environment with Playwright and Google Chrome installed. Leave local port 4329 free and run `python3 tests/release_mac.py ../Tempo-Mac.zip` from the repository. The test starts its own temporary workspace and disables external delivery.
