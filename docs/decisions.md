# Accepted decisions

Index: one line per decision. Open only the areas you are changing. To add one, append its full text to docs/decisions/<area>.md and a line here; when it replaces an older one, update the status of the old line and leave the old text alone.

| No. | Date | Area | Rule | Status |
|---|---|---|---|---|
| [D1](decisions/platform.md#d1) | 2026-12-15 | platform | Rust and SQLite server with a React and strict TypeScript client, bound locally by default. | active |
| [D2](decisions/platform.md#d2) | 2026-12-15 | platform | Local civil dates, media in the private database, no third-party AI or analytics. | active |
| [D3](decisions/design.md#d3) | 2026-12-15 | design | Three-pane layout, first run starts empty, journal prompt defaults to 22:00. | active, partly superseded by D22 |
| [D4](decisions/platform.md#d4) | 2026-12-15 | platform | The three added screen designs and committing verified rows locally are approved. | active, partly superseded by D30 |
| [D5](decisions/tasks.md#d5) | 2026-12-15 | tasks | Date parsing runs locally in English; journal prompts show in the open app, Telegram optional. | active, partly superseded by D33 |
| [D6](decisions/focus.md#d6) | 2026-12-15 | focus | Activity is logged by hand, never recorded without input; old samples stay untouched. | active, partly superseded by D13 |
| [D7](decisions/design.md#d7) | 2026-12-15 | design | Check for a shared component before making a new one. | active |
| [D8](decisions/money.md#d8) | 2026-12-17 | money | Buying list behaviour: archive, quantities, prices and unit-price chart. | superseded by D32 |
| [D9](decisions/money.md#d9) | 2026-12-17 | money | Tempo tracks only the owner's own spending, in its own Money area. | active, partly superseded by D32 |
| [D10](decisions/money.md#d10) | 2026-12-17 | money | Expense categories have editable keywords and monthly limits that inform but never block. | active, partly superseded by D12, D17 |
| [D11](decisions/calendar.md#d11) | 2026-12-17 | calendar | Settings offers Gregorian or Shamsi; stored dates stay ISO Gregorian. | active |
| [D12](decisions/money.md#d12) | 2026-12-17 | money | Big one-off items default to the category Big purchases. | active, partly superseded by D17, D32 |
| [D13](decisions/tasks.md#d13) | 2026-12-17 | tasks | Sidebar order and collapsible sections; the Activity page is removed. | active, partly superseded by D32 |
| [D14](decisions/tasks.md#d14) | 2026-12-17 | tasks | Today is the home page, with compact cards that link to full pages. | active |
| [D15](decisions/tasks.md#d15) | 2026-12-17 | tasks | A smart list is a saved filter beside the normal lists and holds no tasks. | active |
| [D16](decisions/platform.md#d16) | 2026-12-17 | platform | The export.csv import was only an example; it is test data, never workspace data. | active |
| [D17](decisions/money.md#d17) | 2026-12-17 | money | All of Money shares one category list. | active, partly superseded by D32 |
| [D18](decisions/calendar.md#d18) | 2026-12-17 | calendar | Limits of the first Shamsi version for monthly repeats and typed month names. | superseded by T125, which built both |
| [D19](decisions/money.md#d19) | 2026-12-17 | money | Expenses stays calm: one add field, month, search and filter; charts and limits live in Spending. | active, partly superseded by D32 |
| [D20](decisions/money.md#d20) | 2026-12-17 | money | Spending holds all money insights, including Weekly and By item. | active, partly superseded by D32 |
| [D21](decisions/platform.md#d21) | 2026-12-18 | platform | Tempo runs only on the owner's Mac; data/ never leaves it. | active, partly superseded by D29, D30, D43 |
| [D22](decisions/design.md#d22) | 2026-12-18 | design | Paper is the look for the whole app. | active |
| [D23](decisions/money.md#d23) | 2026-12-18 | money | Spending treats every purchase as one stream, without naming its source. | active, partly superseded by D32 |
| [D24](decisions/design.md#d24) | 2026-12-19 | design | The current page uses the soft sidebar fill and a heavier label, no stripe; hover is lighter. | active |
| [D25](decisions/focus.md#d25) | 2026-12-19 | focus | Insights keeps only the daily focus chart and mood by tag. | active |
| [D26](decisions/food-workout.md#d26) | 2026-12-19 | food-workout | Food and Workout are their own pages; weeks follow the calendar setting. | active, partly superseded by D32 |
| [D27](decisions/reflect.md#d27) | 2026-12-19 | reflect | Four automatic habits are seeded once; manual check-ins override them. | active |
| [D28](decisions/reflect.md#d28) | 2026-12-19 | reflect | Journal tags are stored without #, up to 12 per entry; mood by tag shows sample sizes. | active |
| [D29](decisions/mac-app.md#d29) | 2026-12-19 | mac-app | The Mac app is a small Swift window onto the local service; the browser version stays. | active |
| [D30](decisions/platform.md#d30) | 2026-12-19 | platform | Code is in the public repo shm19/Tempo; personal data never is. | active |
| [D31](decisions/design.md#d31) | 2026-12-29 | design | Main buttons, checked boxes and chosen days are olive; delete stays red-brown. | active |
| [D32](decisions/money.md#d32) | 2026-12-29 | money | No Buying list page: things to buy are tasks, things bought are expenses. | active |
| [D33](decisions/tasks.md#d33) | 2026-12-28 | tasks | Typed dates are always recognised; the last date typed or picked wins. | active |
| [D34](decisions/tasks.md#d34) | 2026-12-28 | tasks | Task rows show a filled flag with the priority word after the name. | active |
| [D35](decisions/mac-app.md#d35) | 2026-12-28 | mac-app | The Mac app schedules reminders as macOS notifications. | active |
| [D36](decisions/mac-app.md#d36) | 2026-12-28 | mac-app | The Mac window remembers full screen, Esc never leaves it, and ⌥⌘A and ⌥⌘S add from any app. | active |
| [D37](decisions/tasks.md#d37) | 2026-12-29 | tasks | Tasks opens every open task; Today covers the day, overdue on top. | active |
| [D38](decisions/tasks.md#d38) | 2026-12-29 | tasks | Lists are renamed, moved and deleted from the sidebar; deleting moves tasks to Inbox. | active |
| [D39](decisions/calendar.md#d39) | 2026-12-29 | calendar | Calendar marks the current time and puts tasks without an hour on top of their day. | active |
| [D40](decisions/design.md#d40) | 2026-12-28 | design | Notices are light cards at the bottom right; dialogs open with no button preselected. | active |
| [D41](decisions/calendar.md#d41) | 2026-12-29 | calendar | Time zone follows the Mac or a chosen IANA zone; stored wall times are never converted. | active |
| [D42](decisions/tasks.md#d42) | 2026-12-29 | tasks | Unticking a repeating task removes its next copy only when that copy is untouched. | active |
| [D43](decisions/platform.md#d43) | 2026-12-29 | platform | Tempo moves to a server only the owner controls, reached over a private network. | active |
| [D44](decisions/tasks.md#d44) | 2026-12-30 | tasks | Undo and redo cover item changes in this window, never overwrite a newer edit, and leave settings and lists out. | active |
| [D45](decisions/tasks.md#d45) | 2026-12-30 | tasks | Several tasks are selected with Shift, ⌘ or ⌘A and changed from one bar as one undo step. | active |
