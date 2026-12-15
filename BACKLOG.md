# Tempo
- T1 BUILT · Private SQLite store, Rust API, media, export, CLI and Telegram
- T2 BUILT · Today, lists, tasks, habit check-ins, journal, notes, voice and images
- T3 BUILT · Calendar, focus sessions and weekly insights
- T4 BUILT · Manual activity, rules, reminders and device setup
- T5 BUILT · Optional foreground app minutes, visible separately from manually recorded time. Off by default.
- Later · Offline sync and external calendar feeds
- T6 BUILT · Optional task text parsing with preview and editable dates, time, reminder, deadline and duration. Preserve literal text when disabled.
- T7 BUILT · Package an Apple Silicon launch command and self-hostable build with database backup instructions.
- T8 BUILT · Reject stale deletes and preserve newer recordings across devices.
- T9 BUILT · Collapse the left sidebar into a desktop icon rail, remember preference and preserve the phone drawer.
- T10 BUILT · Shared dropdown for all pickers with consistent styling, keyboard control and accessible labels.
- T11 QUEUED after T10 · Task priority on capture, edit, task lists and calendar. Persist and validate values and sort within groups.
- T12 QUEUED after T11 · Relocate Delete to the editor header overflow menu with a labeled action and confirmation.
- T20 QUEUED after T12 · One shared date picker for task dates, deadlines, Journal, Activity and Calendar navigation. Reuse it in T13. Support keyboard and touch, clearing optional dates and local dates without timezone shifts.
- T13 QUEUED after T20 · Right-click or tap task actions to reschedule, set priority, move, pin, add checklist items, start focus, duplicate or delete.
- T14 QUEUED after T13 · Insights by list and priority, daily activity detail, charts and per-habit eligible days, misses and comparison.
- T15 QUEUED after T14 · Weekly strip, clean habit rows, right panel with editable monthly history, stats and log as shown in the supplied designs.
- T16 QUEUED after T15 · Search titles across notes, tasks, habits and lists with ⌘K or Ctrl+K. Group matches by type, open the selection with Enter and dismiss with Escape.
- T17 QUEUED after T16 · Add a Notes list view alongside cards. Show title, date and a note preview. Offer the same context actions in both views by right-click or a touch-friendly menu.
- T18 QUEUED after T17 · Open Notes in a right-hand writing pane alongside the list instead of a modal. Keep long text scrollable, attachments accessible and unsaved edits safe when switching entries.
- T19 QUEUED after T18 · Give Journal the same list and card views, date and text previews, right-click and touch actions, and side editor as Notes. Keep the entry date, mood, media and reminder workflow intact.
- T21 QUEUED after T19 · Audit existing screens for repeated UI and consolidate remaining duplicates. Check appearance, keyboard use and mobile behavior across callers.
- T22 QUEUED after T21 · Calendar should fit the viewport without horizontal or vertical scrolling. Keep navigation and the entire grid visible on desktop and mobile. Use a “+N more” action for crowded days and verify six-week months and short screens.
- T23 BUILT · Record the outstanding requests and shared design rule. Work through queued rows one at a time in file order, verifying each before marking it built.

## Shared UI rule

Apply this to every row now. Check for an existing component first. Extract a shared component at the second use or sooner when reuse is planned. Keep styling, accessibility and interactions in one place. Reuse the action menu across tasks, notes and journal, and the writing pane across notes and journal.

## Acceptance details for the queue

- T11 · High, medium, low and none with distinct flags. Existing tasks default to none. Keep pinned tasks first.
- T13 · Quick dates include today, tomorrow, next week and a date picker. Keep ordinary click for editing. Confirm deletion.
- T14 · Select a day to see completed task titles, focus sessions and logged activities. Show time by list and clearly label which charts respond to filters. Explain habit percentages with check-ins out of eligible days, missed dates and the previous week.
- T15 · Seven selectable days with completion rings. Each habit row has an icon, total days, streak and separate check-in circle. Select the name to open the right pane. Show monthly count and rate, lifetime count, current streak and a log. Navigate to previous months and add or undo check-ins. Exclude future dates and days before tracking started.
