# Unreleased

## Changed

- **Buying list** is now a normal task list. Its page, orders and "Add to Buying list" in recipes are gone. Saved orders are converted once: what is still to buy becomes tasks, what was bought becomes expenses.
- **Expenses** take a number of items and words such as yesterday in one line, and ⌥⌘S opens a quick expense dialog.
- **Today** groups tasks by list, **Tasks** opens every open task, and the Due today smart list is gone.
- **Calendar** marks the current time and shows tasks without an hour on top of their day.
- **Lists** and smart lists have a right-click menu to rename, move and delete.
- **Undo and redo** with ⌘Z, ⇧⌘Z or the buttons beside the Tempo name.
- **Several tasks** can be selected with Shift, ⌘ or ⌘A and changed together; checklist items can be selected too.
- **Mac app** sends reminders as macOS notifications and remembers full screen.
- **Time zone** can be chosen in Settings instead of following the Mac.
- **Look:** olive main buttons, priority flags with a word, and light notices at the bottom right.

## Upgrade from 2.0.0

The first start converts the database to version 3 and first writes a copy next to it, ending in `.before-v3.sqlite3`. The 2.0.0 server cannot open the converted database, so going back needs the old binary together with that copy.

# Tempo 2.0.0

Released December 20, 2026 · Apple Silicon Mac · [README](README.md) · [feature map](docs/feature-map.md)

## What ships

- **Paper look** across every page: warm paper surfaces, ink text, terracotta accents, Fraunces headings and full-height detail panes.
- **Tasks** gain smart lists (built-in Today, Tomorrow, Next 7 days and your own saved filters), TickTick-style inline add, `~` to pick a list and `!` to pick a priority, and a Completed group per list. Clicking Tasks opens Today.
- **Today** is a home page with tasks, habits, focus, journal and spending cards.
- **Money:** Expenses, a Buying list with orders and unit prices, Spending with monthly and per-item insights, and per-category limits that warn without blocking.
- **Food** (meal plans, protein, recipes to the Buying list) and **Workout** (moves, weekday groups, set logging, monthly progress).
- **Reflect:** journal #tags with mood by tag in Insights, automatic habits for journal, workout, spending and eating at home, and a habit history pane.
- **Insights** focuses on focus time per day with list and priority filters and a per-day breakdown.
- **Settings** redesign, with Shamsi (Solar Hijri) calendar support.
- **Mac app** (`mac/build.sh --install`): a native window with sidebar controls, a menu bar icon and a global ⌥⌘A shortcut for a new task. Tempo can run as a launchd background service.

## Removed

- The Activity page, the hourly check-in and Insights plan vs actual. Existing activity records are kept and still readable with `tempo list activity`.

## Upgrade from 1.0.0

1. Wait for Saved, then run `./bin/tempo backup "$HOME/Tempo-before-2.0.0.sqlite3"`.
2. Pull or extract 2.0.0, run `npm ci && npm run build`, copy `target/release/tempo` to `bin/tempo` and restart the server.
3. On first start the server adds four automatic habits (Daily journal, Workout, Log spending, Eat at home). Delete any you don't want.
4. Reload open browser tabs and the Mac app once.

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
