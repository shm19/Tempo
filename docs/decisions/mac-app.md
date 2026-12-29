# Decisions · Mac app and reminders

Append-only. The [index](../decisions.md) shows which are still active.

## D29

Mac app as a native window (2026-12-19, supersedes the Tauri plan in decision 21 and T133). Tempo already runs as a launchd service on 127.0.0.1:4300, so the Mac app is a small Swift/WebKit window onto it rather than a bundled server. It needs no Xcode (swiftc from the command line tools), adds native sidebar controls and menus, and the browser version stays fully supported on the same data.

## D35

Reminders as macOS notifications (2026-12-28, extends decisions 3 and 6). The Mac app schedules task, habit and journal reminders with macOS, so they arrive with the window closed. The browser keeps its in-app banner, and Telegram stays optional.

## D36

Mac app window (2026-12-28, extends decision 29). It reopens in full screen if it closed that way, Esc never leaves full screen, and full screen shows no toolbar strip until the pointer reaches the top. ⌥⌘A adds a task and ⌥⌘S an expense from any app, each in a small dialog over the current page.
