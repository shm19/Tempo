# Tempo backlog

[Review and rate 18 journeys](docs/journeys/review.html) · [Feature map](docs/feature-map.md)

Work through the design pass in order, one row at a time. External checks and later ideas are tracked separately.

## Design review

- T101 BUILT · [Buying list preview](docs/design/mockups/purchases.html) and [Purchase insights](docs/design/mockups/purchases.html#insights) · Open on Weekly, followed by By item and All purchases. Item links open By item directly. Search all transactions by item, date or price. Compare spending by item and plot unit price by purchase date from the sixth transaction. [Saved items](docs/design/mockups/purchases.html#saved) link repeat orders by product ID. Details show only the current order. [Purchased](docs/design/mockups/purchases.html#purchased) groups completed orders by day within a month, 20 per page, with all-month search. Tier L · Implement approved design in React and Rust with versioned orders, stable product IDs, integer minor units, partial payments, archive and Insights. Verify on isolated SQLite and run CI. Owner defaults 2026-12-17 in decision 8. Senior review fixes applied 2026-12-17: linked saved items with Change, fresh version on row edits, exact-match Enter, shared SearchBox and NewGroupForm, stricter server checks. Checked on an isolated SQLite against the mockup. The due-date wrap with the pane open was fixed in T102.
- T102 BUILT · Buying list polish. Keep the due date in its own column while the order pane is open, as in the mockup. Show fractional prices with two decimals (44.60, 14.50) and whole amounts without (29, 600). Tier S. Done: tests for the money format, checked in the browser with the pane open.
- T103 BUILT · Create new item focuses the item name field. Tier S. Done: component test, checked in the browser.
- T104 BUILT · Expenses mockup [docs/design/mockups/expenses.html](docs/design/mockups/expenses.html), approved by the owner 2026-12-17 after one revision (plain Money section, three tiles, per-category months, category limits). Daily check-in added in T109.
- T105 BUILT · Sidebar in three sections: core (Today, Tasks, Calendar, Focus, Activity, Insights, task Lists), Reflect (Journal, Habits), Money (Expenses, Buying list, Spending). Buying list leaves Lists. Tier M · Done: component test, browser check against the mockup.
- T106 BUILT · Expenses ledger. New `expense` kind (description, date, amount in whole cents, category, note, attachments). Ledger grouped by day within a month, month picker, search across months, category chips, add/edit pane, quick add. Buying list payments appear as rows tagged Buying list and open their order; never entered twice. Tiles: Spent this month, vs last month as percent over the same days, days covered with days left and daily average. Tier L · Done: Rust and web tests, browser check against the mockup.
- T107 BUILT · Categories (decision 10): defaults Groceries, Eating out, Bills incl. rent, Transport, Home, Health, Entertainment, Electronics, Other with emoji; editable keywords per category for guessing; optional monthly limit and warn-at percent per category on a Limits screen; each Buying list group maps to a category. Limits are informational: status only on the Limits screen and Spending, never blocking or warning while adding. Tier L · Done: tests, browser check.
- T108 BUILT · Spending page in tabs, including each category's limit status (near/over, decision 10) (owner 2026-12-17: the page scrolls too long), sharing the month picker: tiles, last 6 months (expenses and Buying list), by category for a month, one category across 6 months with average, limit and on-pace line. Tier M · Done: tests, browser check.
- T109 BUILT · Daily expense check-in (no limit warnings while adding, decision 10): add today's expenses one by one, or "No spend today" to mark the day. An amber “Add today” label and banner stay until today has an expense or is marked No spend (owner: not “log”). Tier M · Done: tests, browser check against the mockup.
- T110 DROPPED · Convert imported rows. Owner 2026-12-17: the export.csv import was only an example to show the idea, its data does not belong in Tempo; the 289 imported purchases stay in his workspace for now and are removed only when he asks (decision 16). A convert screen and endpoint were built and discarded uncommitted.
- T111 BUILT · Rename “Log purchase” to “Add purchase” across the Buying list, order pane, mockups and tests (owner 2026-12-17). Tier S · After T106 lands, since it shares BuyingList.tsx.
- T112 BUILT · Shamsi calendar option in Settings (decision 11): displayed dates, shared pickers, Calendar month view, Insights and Expenses/Spending months follow Shamsi months in English letters with Saturday-first weeks; stored dates stay ISO; the Limits month (Limits.tsx today.slice(0,7)) must follow it. Tier L · After T109, since it touches the shared date components the Money rows use. Done: tests for conversion and month boundaries (Esfand leap years), browser check in both modes.
- T113 BUILT · Inline task adding on every list (owner 2026-12-17, TickTick-style screenshot): a single add field at the top of Today, Tasks and each list with a small date chip on the right (Today by default on Today, none on lists unless the list default says so) and a "Shift+Enter add description" hint. Enter adds the task in place and keeps the field focused for the next one; no detail pane opens. Shift+Enter adds a description line before saving. Date parsing stays as in Quick Capture. Tier M · After T112. Done: component tests, browser check on Today and a list.
- T114 BUILT · Option+A (Alt+A) shortcut: from anywhere outside a text field, focus a title-only add field for the current list (or Inbox with task defaults when the page has no list) and Enter adds the task without opening details. Use the physical key code so macOS's "å" does not block it; inside text fields the key types normally. Tier S · After T113. Done: shortcut test, browser check.
- T115 BUILT · Completed group in list views (owner 2026-12-17 screenshot): under each list's open tasks, a "Completed" heading with its count and a disclosure arrow; completed tasks show a ticked checkbox, lower opacity and their completion date on the right, newest first. Clicking the heading hides or shows the group, remembered per list in this browser. Unticking moves a task back to open. Tier M · After T113, which reworks the same list view. Done: component tests, browser check.
- T116 BUILT · Sidebar (decision 13): Today, Tasks with the task lists nested beneath it as a collapsible group (+ New list), Calendar, Focus, Insights; Reflect and Money as collapsible sections; collapse state remembered in this browser; icon rail and phone drawer keep working. Tier M · After T117. Done: component test, browser check.
- T117 BUILT · Remove Activity (decision 13): tag `parked/activity` first, then remove the Activity page, hourly check-in, Insights plan-vs-actual mode and CLI activity minutes; keep existing activity records untouched; update README, feature map and tests. Tier M · Done: CI green, browser check that nothing links to Activity.
- T118 BUILT · Approved by the owner 2026-12-18 (tasks-filters.html) with one change: no "Shift+Enter add description" hint (T132). Defaults kept: adding in Next 7 days or Overdue uses today's date; built-in smart lists can be deleted; filters remembered per browser; no Tags or Status filter (tasks have no tags, the Completed group covers status); Sort lives in the Filter popover. Filter redesign mockup for Tasks and lists: Tasks shows all tasks with no filter by default; filters (list, priority, status, date, sort) are opt-in, visible as removable chips, and remembered per page in this browser. HTML mockup in docs/design/mockups/ for the owner to approve; include smart lists (decision 15): Save as smart list, the Smart lists group under Tasks with Tomorrow and Next 7 days, edit and delete. Tier M · Done: owner approval.
- T119 BUILT · Build the approved filter design (T118) on Tasks, Today and lists, with remembered filters. Tier M · After T118, T113 and T115, which share the list view. Done: component tests, browser check against the mockup.
- T120 BUILT · Approved by the owner 2026-12-18 (today-home.html), without the Shift+Enter hint (T132) and the old Add today label. Defaults kept: Focus Start opens the Focus page with a session running; Done today collapsed. Today home mockup (decision 14): compact cards for today's tasks (with inline add), habits to tick, journal written or not, today's spending with the Add today status, and focus; each card opens its full page. HTML mockup in docs/design/mockups/ for the owner to approve. Tier M · Done: owner approval.
- T121 BUILT · Build the approved Today home (T120). Tier L · After T120, T116 and T113. Done: component tests, browser check against the mockup.
- T122 BUILT · Smart lists (decision 15): saved filters stored in settings (name, icon, filter), shown under Tasks in the sidebar with counts; defaults Tomorrow and Next 7 days; create from any filter, rename, reorder, delete; opening one shows the list view with that filter and inline add using its date when it has one. Tier L · After T119. Done: Rust and web tests, browser check against the T118 mockup.
- T124 BUILT · One category list for Money (decision 17; owner 2026-12-17: "when editing a purchase I can't edit its category" and "buying purchase and spending now both use same categories, no need for every day"). Orders store `category` instead of `group` (server validation like expenses); the order pane shows Category with the shared categories and New category; the Buying list groups and sorts by category with category icons; Expenses, Spending and Limits read the order's category directly; remove buyingGroups, groupCategories, the Limits group-mapping section and the Everyday default. One-time migration of saved orders: group → mapped category, else same-name category, else Other, keeping a backup first on the owner's data. Tier L · Next after T112. Done: Rust migration test, web tests, browser check on a copy of the owner's data.
- T125 BUILT · Shamsi follow-ups (decision 18): with Shamsi on, Monthly repeats use the Shamsi day of month (server reads the calendar setting; day 31 clamps to the month's last day), and Quick Capture parses Shamsi month names (Farvardin…Esfand, e.g. "Dey 5"). Tier M · After T124. Done: Rust repeat tests across Shamsi months, parser tests.
- T126 BUILT · Approved by the owner 2026-12-17 ("I love it") with the listed defaults: Buying list check is the task checkbox shape, Weekly starts on the app's week start (Saturday under Shamsi, else Monday), Buying list tiles removed, By item sorted by frequency, a Buying list row opens the existing order pane. Mockup of the calmer Money pages (decisions 19, 20): Expenses and Buying list redrawn task-like, Spending with Weekly and By item tabs, with the shared Filter button (category multi-select, default all). docs/design/mockups/money-calm.html for owner approval. Tier M · Done: owner approval.
- T127 BUILT · Build calmer Expenses (decision 19): remove tiles, Limits/Spending/Add today buttons, banner, Today's spending page and sidebar label; add field at top like tasks; Add expense defaults to today; small "today not added" line with No spend; shared Filter button. Tier M · After T126. Done: tests, browser check against the mockup.
- T128 BUILT · Build task-like Buying list (decision 19): task-style rows, add field at top, shared Filter button (categories, priority, due), category management removed from the Buying list. Tier M · After T127. Done: tests, browser check against the mockup.
- T129 BUILT · Move purchase insights into Spending (decision 20): Weekly and By item tabs over all spending; remove the Buying list Insights page and link. Tier M · After T128. Done: tests, browser check against the T126 mockup.
- T130 QUEUED · Unticking a completed recurring task leaves the next copy it already spawned, so the task can appear twice (found in the T115 review, existed before). Decide with the owner: remove the spawned copy when it is untouched, or keep both. Tier S · Waiting on owner.
- T131 BUILT · One capture component (decision 7): Expenses/Buying list use web/CaptureField.tsx and tasks use the inline Capture in web/Tasks.tsx, built in parallel branches. Merge them into one shared field (Enter adds and keeps focus, composition-safe, Undo toast) used by all three. Tier S · After T125. Done: tests, browser check on all three pages.
- T132 BUILT · Remove the "Shift+Enter add description" hint under every Add task field so the field is shorter (owner 2026-12-18). Shift+Enter still adds a description. Tier S. Done: tests, browser check.
- T148 BUILT · Delete a focus session (owner 2026-12-18: "I added a focus record mistakely and there is no way to remove it"). Feature map line 116 says focus records have a confirmed Delete in More actions; the Paper Focus history has no way to reach it. Each session in Focus history gets a reachable Delete (row menu or the edit form) with confirm and Undo. Tier S · Done: component test, browser check on a copy.
- T149 BUILT · Sidebar shows the current page clearly (owner 2026-12-18: "on the sidebar its really hard to see what page i'm in"). The active row gets a visible fill, a terracotta mark at the edge and ink text, at 3:1 against the sidebar; hover stays quieter than active. Tier S · Done: theme.mjs pair check, browser check on every page.
- T150 BUILT · One button and hover system on every page (owner 2026-12-18: "the primary key and hover also in each page is incostint"). One primary style, one secondary, one quiet/ghost, one row hover, defined once in style.css; pages stop restyling buttons locally. A check fails when a page CSS file sets background or color on button classes outside the shared ones. Tier M · Done: lint/scan check, tests, browser check on every page.
- T151 BUILT · Soften the active sidebar fill and retain the terracotta edge. Supersedes the full-row contrast target in T149. Checked on Today and covered by theme checks.
- T152 BUILT · Add buttons beside inline task and Buying List capture open the detailed editors. Shorten the expense placeholder to Add an expense. Verified on the separate port 4301 preview with a copy of the workspace database.
- T153 BUILT · Use the sidebar hover fill for the active page, with a heavier label and no left stripe. Supersedes T151. Verified in the branch preview.
- T154 BUILT · Standalone Food. Review and edit any day, plan lunch and dinner, log protein eaten, and send selected recipe ingredients to the Buying List. Use the approved Food layout and selectable date headings. Tier L. Verified Friday edits, protein totals after reload, and groceries on isolated SQLite.
- T155 BUILT · Remove the Habits help paragraph and expand the shared emoji picker with muted colors. Verified in the branch preview and covered by the habit icon test.
- T156 BUILT · Give Journal photos a consistent thumbnail grid and open full images in an in-app modal. Keep Escape inside the viewer and restore thumbnail focus. Verified with upload on desktop and mobile.
- T157 BUILT · Show Weekly in habit rows and keep configured weekdays in the detail pane. Verified the existing streak behavior skips rest days and stops at a missed scheduled day.
- T158 BUILT · Keep only the daily focus chart on Insights, with week navigation and list and priority filters. Remove the reports beneath it. Verified in Chrome.
- T159 BUILT · Open a daily focus breakdown from each bar. Show session titles, times, and totals grouped by list, with the same filters as the chart. Verified with 98 minutes across three groups.
- T160 BUILT · Workout below Food. Add a move library, repeating weekday groups, set logging, optional session duration, and monthly exercise progress. Approved design in docs/design/mockups/workout.html. Verified recurring sessions, set logging, reload, and month breakdown in Chrome.
- T161 BUILT · Automatic Habits for Journal entries, completed workouts, logged expenses, and at least one eaten home meal per day. Support manual check-in overrides. Verified all four source actions and overrides across reload in Chrome.
- T162 BUILT · Journal tags (owner: hashtags) and mood by tag in Insights below Focus time per day. Show individual mood counts and sample sizes. Chips show #tag; a leading # is stripped; Enter or comma adds; earlier tags are suggested; search matches tags with or without #. Started by Codex, finished by Claude.
- T163 BUILT · Review fixes for Codex rows T151–T162: food day index on existing databases, seed automatic habits at server start (not on GET), cap automaticExcluded, legacy-habit regression test, Buying List grocery dedupe by title, Food and Workout weeks follow the Shamsi week start, shared iconButton class, one grocery message, distinct Add task names, controls disabled while saving, automatic habit tests, tag added on blur. Branch codex/tempo-next.
- T164 BUILT · Sidebar: keep the T153 current-page look (owner 2026-12-19) but give hover on other rows a lighter fill, so the current page always stands out; theme check that hover differs from current.
- T165 BUILT · Automatic habits (T161) sit in their own section below the owner's habits, separated by space, with a small label saying they update automatically (owner 2026-12-19). All 4 are seeded.
- T166 BUILT · Hardening from the T162–T163 review: a failed automatic-habit seed is logged and the server keeps serving; test that seeding runs once across restarts and deletes; tag remove buttons at least 24px; announce removed tags; NFC-normalize tags; drop the unused planGroceries result.
- T167 BUILT · Typing or pasting several tags separated by commas adds each as its own tag (found in the browser check: #weekend,Family became one tag).
- T168 BUILT · Tasks gets a built-in Today smart list (tasks due today) with its own icon like Tomorrow, first under Tasks and not removable; clicking Tasks in the sidebar opens it by default (owner 2026-12-19). The plain all-tasks view is now reached only through a list or filter, not the Tasks button.
- T169 BUILT · Mac app with sidebar controls (owner 2026-12-19; keep the web version too). Native Swift window (mac/TempoApp.swift, built by mac/build.sh, no Xcode) showing the Tempo service on 127.0.0.1:4300: toolbar sidebar button and View > Toggle Sidebar (⌃⌘S), Go menu (⌘1–9 pages, ⌘, Settings), Find (⌘F), Quick Capture (⌘⇧Enter), Reload (⌘R), photo picker, microphone, downloads to ~/Downloads, outside links open in the browser, starts the launchd service if it is down. Verified it loads the live app; window look checked by the owner.
- T170 BUILT · Tempo icon in the macOS menu bar (owner 2026-12-19): menu with Open Tempo, Quick Capture, Today, Tasks, Focus, Journal, Habits, Expenses and Quit. Installed in ~/Applications; look checked by the owner.
- T171 BUILT · Global shortcut ⌥⌘A (owner changed it from ⌃⌥T) adds a new task from any app (owner 2026-12-19): brings Tempo forward and opens Quick Capture; also in the menu bar menu as New Task. Carbon hot key, so no Accessibility permission. Owner to confirm it fires from other apps.
- T172 BUILT · Mac app crashed when ⌥⌘A or the menu bar reopened a closed window (owner 2026-12-19). The closed window was freed (EXC_BAD_ACCESS in makeKeyAndOrderFront); it is now kept alive on close. Owner to confirm.
- T173 BUILT · Like TickTick (owner 2026-12-20, screenshots): while typing a task title, ~ opens a list picker (lists with icons, filtered as you type, current list checked) and ! opens a priority picker (High, Medium, Low, None). Picking inserts the token (e.g. ~test, !) and sets the task's list or priority; the token is removed from the saved title. Works in inline Add task fields and Quick Capture. Reviewed; checked in the browser on a copy of the owner data.
- T174 BUILT · The Mac app kept showing the old build after an update (owner 2026-12-20: ~ and ! not working on the app). Pages now send Cache-Control: no-cache, and the app loads and reloads (⌘R) without its cache.
- T175 BUILT · Archify scan (owner 2026-12-20) found a module import cycle Personal -> Settings -> Personal; a second, Personal -> TodayCards -> Personal, showed up once checked. The settings preference helper moves to web/preference.ts, Settings is imported directly, and scripts/check.mjs now fails the lint on any runtime import cycle in web/.
- T176 BUILT · Public README with screenshots and a feature map (owner 2026-12-20). Screenshots in docs/screenshots/ come from a throwaway demo database with invented data, never the owner's. Stale feature-map lines (dark theme, mint, Activity, Buying list tag) updated.
- T177 BUILT · Tag a stable usable version (owner 2026-12-20): Tempo 2.0.0 in Cargo, npm and the Mac app, CHANGELOG entry with upgrade steps, annotated tag v2.0.0 pushed with v1.0.0.
- T178 BUILT · ~ picks the category inline in Add an expense and in the Buying list add field (owner 2026-12-21), reusing the task token picker (T173). A picked category overrides the keyword guess; the token is stripped from the description; the price keeps being read from the text.
- T179 BUILT · The "Added" toast on Expenses stretched into a huge black shape and pushed the details pane down while a pane was open (owner 2026-12-24). It was a cell in the page grid; every dismissible Alert now mounts in the shared floating container, Buying list included.
- T180 BUILT · Add an expense understands yesterday, day before yesterday, N days ago, last Friday and دیروز, shows the day in the field while typing and strips it from the description; Transport keywords gain snap, tapsi and تپسی, in the defaults and in the owner's saved settings (owner 2026-12-24).
- T181 BUILT · Daily automatic backup of the Mac database outside the project folder, 30 kept, with a notice when it fails (Fable review 2026-12-24, owner: "Fix top five").
- T182 BUILT · Ticking or dragging a task in Calendar, or adding one more of an item in Buying list, while its pane is open no longer leaves the pane unable to save; a version conflict no longer offers a Retry that cannot work (Fable review).
- T183 BUILT · Quick add leaves ordinary words alone: bare month names, and sun, sat, mar, may or wed inside a title, are not dates; "at 5" means 17:00 (Fable review).
- T184 BUILT · Add an expense picks the price, not the quantity, in "2 pizzas 30", and drops the word after a price in "شیر ۲۰ هزار" (Fable review).
- T185 BUILT · A repeating task that is unticked, whose next copy is deleted, makes a new copy when completed again (Fable review). T130 stays open.
- T186 BUILT · Reminders show and chime on the Focus page too, and a dismissed one stays dismissed for the session (Fable review, owner: "and then do the next as well").
- T187 BUILT · Workspace search finds text inside journals, notes and tasks, with a snippet, at most 50 results per group (Fable review).
- T188 BUILT · A running focus timer redraws only its clock, and the focus history shows the latest 100 records with Show more (Fable review).
- T189 BUILT · The daily summary counts automatic habits as done (Fable review).
- T190 BUILT · The Mac app reloads by itself when its web process dies or a load breaks off (Fable review).
- T191 BUILT · Limits page layout (owner: "fix the layout issue"): the New category buttons no longer break their words, limit fields line up in every row, editable names sit on the same line as locked ones, icons are centred, hidden buttons take no space anywhere.
- T192 BUILT · Global shortcut to add an expense (owner: "add command + option + s global to add expense similar to task"). ⌥⌘S opens Expenses with the add field focused; the Mac app registers it system-wide and adds New Expense to its menu bar menu.
- T193 BUILT · Number of items on an expense (owner: "add an option to put number of items for expenses"). Optional, in the detail pane and inline as x3; the amount stays the total and rows show 3 × the price of one.
- T194 BUILT · Spending by item (owner: "layout has some problems", "it should divide the total amount with number of items"). A Price per item tile, item counts with the price of each in the list, a sort control that stays on one line, and space under the unit-price hint.
- T195 BUILT · Tests give the same result at any hour: the sidebar test no longer breaks after the 22:00 journal reminder.
- T196 BUILT · Undo keeps workout rules (Codex review 03). Restoring a deleted group is refused when its weekday was given to another group; a day record created again gives a clear message.
- T197 BUILT · Undo never doubles a repeating task (Codex review 04). A deleted next repeat stays deleted when completing the task again already made a new one.
- T198 BUILT · "Due today" is the name of the built-in smart list (Codex review 09), so it no longer shares a name with the Today page, which also counts overdue tasks.
- T199 BUILT · Prices that do not divide evenly show ≈, and the unit-price chart shows the amount paid (Codex review 07).
- T200 BUILT · Receipts upload again by themselves when an earlier upload expired before the save (Codex review 06). Tasks, journal and expenses share one upload helper.
- T201 BUILT · The Mac app opens only Tempo's own address inside its window and allows only the microphone, never the camera (Codex review 05).
- T202 BUILT · `tempo backup` refuses a missing or empty database instead of saving an empty backup (Codex review 01).
- T203 BUILT · / in a task description adds a checklist item (owner: "if I write / it should be a shortcut to create check item"). Only on an empty line, so 1/2, dates and links still type normally.
- T204 BUILT · Tests give the same result on any day: the Shamsi chip test no longer breaks on 28 December 2026.
- T205 BUILT · One Backspace or Delete removes an empty checklist item (owner: "a single delete should delete the check item"), including the new empty one. The cursor goes to the item above, or back to the description after the last one.
- T206 BUILT · Quick capture (⌥⌘A, ⌘⇧Enter) adds to the list that is open (owner: "when I'm in a list and add a task it should be on the same list not inbox"). Smart lists and other pages still use the default list.
- T207 BUILT · Selected and hovered rows use the sidebar colours, without the red line (owner: "the red line is not needed and the color of select and hover its better to match the side bar colors"). One shared rule covers tasks, Buying list, Expenses, Spending items and Journal.
- T208 BUILT · Notifications sit at the bottom right (owner: "move this notifications as alert to bottom right"), above the footer when a task is open so they never cover its buttons.
- T209 BUILT · Modals open with no button preselected (owner: "auto select is not needed for modals"). Tab still reaches the buttons and Escape closes. Quick capture and search still put the cursor in their field.
- T210 BUILT · Notifications look like the rest of Tempo (owner: "better to change the colors of alerts because it does not match the other design"): a light paper card with a thin edge and a green tick; errors are light terracotta.
- T211 BUILT · Quick capture has a date picker, and typed dates are always recognised (owner: "add a date picker here as well and also remove recognise date option it should always try to recegonise"). The wand button and its Settings row are gone; the last date typed or picked wins.
- T212 BUILT · Task rows show priority as a filled flag with the word right after the name (owner: "its really hard to see the priority of a task without opening its detail"; picked option B of docs/design/mockups/task-priority.html).
- T213 BUILT · Quick capture controls run priority, date, list (owner: "the order should be prioriy then date then list for quick capture").
- T214 BUILT · Mac app remembers full screen (owner: "if it was closed at full screen then open at full screen again").
- T215 BUILT · Quick expense dialog on ⌥⌘S, like quick capture for tasks (owner: "add a similar modal for adding expeses like adding tasks"). It replaces jumping to the Expenses page.
- T216 BUILT · Esc never leaves full screen in the Mac app (owner: "when I hit esc to close a modal it exists the full screen"). ⌃⌘F, the green button and the View menu still do.
- T217 BUILT · Full screen has no toolbar strip (owner: "get rid of the black line at the top with a sidebar icon"). It slides in with the menu bar when the pointer reaches the top edge, in light colours.
- T218 BUILT · ⌘B shows or hides the sidebar (owner: "add command + b for toggling the side bar").
- T219 BUILT · macOS notifications for task, habit and journal reminders from the Mac app (owner: "Yes, add them"). Before this, reminders were only a banner inside an open window.
- T220 BUILT · Today groups its tasks by list like the Tasks page (owner: "I want to see the same grouping for tasks list that we had on tasks page on Today page (home) as well"). Overdue stays on top and Done today stays collapsed.
- T221 BUILT · Clicking the empty middle of a task detail starts writing in the description (owner: "although description starts at top clicking on middle of the task detail page should enable us to write").
- T222 BUILT · Due today smart list removed (owner: "due today is not needed you can remove it"). Tasks opens every open task; the Today page covers today.
- T223 BUILT · Right-click menu on lists and smart lists: rename, move, delete, edit filter (owner: "I should be able to right click for edit rename delete or change position of smart list or other lists").
- T224 BUILT · Calendar shows the current time, puts tasks without an hour on top of their day, and drops the Task button (owner: "calendar does not need to have add task button on top right", "with a single look you can see what is ahead", "not having the exact hour does not mean its not scheduled").
- T225 BUILT · Clicking outside the smart list filter editor closes it without saving; Cancel and Save filter sit bottom right with more space above (owner: "smart list modal does not get closed when you click outside it").
- T226 BUILT · Main buttons and chosen pills are olive instead of black (owner picked option B: "it does not look good").
- T227 BUILT · Buying list page removed; "Buying list" is now a normal task list with the same icon, and recipes no longer send groceries (owner: "I'm never using it I only add expenses and I can use tasks to write the items I need to buy"). Saved orders are converted once.
- T228 BUILT · Docs brought up to date after rows 203–227 (owner: "update the docs and decissions"): decisions 33–40, README text and screenshots, domain model, changelog and CLAUDE.md.
- T229 BUILT · Reordering an overdue task on Today keeps its list and pin (review). Overdue mixes lists, so the row it lands on no longer decides them.
- T230 BUILT · Mac reminders stay current while the window is closed or a task is open (review). A task finished elsewhere drops its reminder within about 30 seconds.
- T231 BUILT · Pushing and `npm run ci` build into target/web-check instead of web/dist, so they never change the running app (review). Lint checks it.
- T232 BUILT · Expenses in the Mac app's Go menu and menu bar opens the page (review). Lint checks that every menu page has its sidebar button.
- T233 BUILT · Allowing notifications after blocking them schedules the existing reminders when Tempo is next in front (review).
- T234 BUILT · Deleting a list no longer overwrites a half-typed task in Inbox (review); the deleted list's own draft is dropped when both exist.
- T235 BUILT · An active filter in Tasks and Insights follows a renamed list (review).
- T236 BUILT · "can I have the option to choose my timezone instead of reading it from my mac": Settings → Calendar & dates → Time zone, used by the web app, server, reminders and calendar file.
- T237 BUILT · After reordering tasks on Today, the filter chip reads "Your own order" instead of "Sorted by undefined" (found while checking T236).
- T238 BUILT · "why does spotlight opens 3 tempo, when there is only one app": the Mac app is built in `mac/build.noindex`, which Spotlight skips, so only the installed app is listed.
- T239 BUILT · "increase the width for calendar and use all the space you can": Calendar fills the whole area beside the sidebar.

## Design pass

Use shared components throughout. Check keyboard and touch access, reduced motion and rapid reversals in the running app. Individual effects already present in a few places do not count as app-wide completion.

### Visual consistency

- T25 BUILT · Concentric corners. Set the inner radius to max(0, outer radius − padding). Verify 24px around 16px padding produces 8px inside.
- T26 BUILT · Use shared spacing tokens in multiples of 4px for margins, gaps and padding.
- T27 BUILT · Give raised surfaces a soft ambient shadow, tight contact shadow and subtle top edge. Example shadow geometry is 0 24px 48px -12px, 0 2px 4px and inset 0 1px 0 with low-opacity white.
- T28 BUILT · Lighten dark surfaces as elevation rises. Reference colors are base #090909, primary #181818, elevated #27272A and overlay #3F3F46. Check text contrast on each.
- T29 BUILT · Aim for 60% background, 30% cards and structure, 10% accent for actions and selected states. Keep priority and status cues distinguishable.

### Interaction and motion

- T30 BUILT · Make motion interruptible from the outset. Reversing or retargeting midway must continue immediately from the visible state without jumping or queuing. Repeat this check on every subsequent interaction.
- T31 BUILT · Buttons scale from 1 to 0.96 on press and spring back on release or cancellation.
- T32 BUILT · Slide the active tab highlight while animating its width. Test rapid switches between short and long labels.
- T33 BUILT · Count from the displayed number to the new value on changes, including decreases. Verify the exact final value after rapid updates.
- T34 BUILT · Expand cards in place from their current bounds. Preserve the user's position on collapse.
- T35 BUILT · On desktop with a mouse, let magnetic buttons lean toward the pointer by at most 10px. Return to rest on exit and keep the hit area stable.
- T36 BUILT · Center the spotlight precisely under the cursor, including after scrolling. Clear it on pointer exit.
- T37 BUILT · Morph icons between states. Use a ±45° rotation over 300ms where appropriate and verify reversal.
- T38 BUILT · Reveal expanding button labels on hover and :focus-visible. Keep accessible names available throughout and provide a touch equivalent.
- T39 BUILT · Forward navigation enters from the right and backward navigation from the left. Check both directions in Calendar and habit history.
- T40 BUILT · Animate sorted rows from their old positions to their new ones. Track rows by identity and preserve keyboard focus.
- T41 BUILT · T64 already saves manual order and list moves. Move neighboring items aside during dragging, before drop. Restore the original order on cancellation.
- T42 BUILT · T62 confirms deletion. Animate deleted items out. Undo must restore the actual item and animate it back into its original position. Verify the restored data survives reload.

## Integration follow-ups

- T75 BLOCKED · Local simulation passed for capture, listing, completion and a single timed reminder. Live server reported Telegram unconfigured on 2026-12-16. No messages sent. Telegram commands and reminders have automated coverage. With a configured private bot and permission to send, verify capture, list, completion and one timed reminder end to end. Record the result without chat IDs or tokens.
- T76 BUILT · Structured CLI summaries are available. Document and test a weekly review with an external scheduler and agent using summaries only. Check that the report compares days and suggests one change. Scheduling and delivery remain opt-in.

## Settings redesign

- T135 BUILT · Approved by the owner 2026-12-18 (settings.html) with one change: every select uses Tempo's own dropdown, not the browser's. Designer's open-question defaults kept. Settings mockup (owner 2026-12-18: "update the setting … options and design"): audit every current option, drop what no longer applies (Activity is gone, Money moved), add what is missing (calendar system, smart lists, Money categories and limits entry point), group them into clear sections, and redesign the page in Tempo's calm style. HTML mockup in docs/design/mockups/settings.html for owner approval. Tier M · Done: owner approves.
- T136 BUILT · Build the approved Settings design (T135); saved settings keep their values (rule 11). Tier M · After T135. Done: tests, browser check against the mockup on the owner's data copy.
- T137 BUILT · Empty list states (owner 2026-12-18: "the empty layout for when a task list is empty is ugly … more beautiful like tick tick"): a calm centred illustration (simple inline SVG in Tempo colours), a short title and one line of help per context (empty list, empty smart list, empty Today, nothing matches a filter, empty Inbox), with the Add task field staying the main action. Tier S (UI look, Opus builder). Done: component tests, browser check, owner sees it.
- T138 BUILT · Habits: remove the custom interval option; a habit repeats Daily or Weekly only (owner 2026-12-18: "daily and weekly is good enough for now"). His data was wiped, so no saved habit uses an interval; the server may keep reading old values. Tier S · Done: tests, browser check.
- T143 BUILT · Spending without the Buying list split (decision 23; owner 2026-12-18: "items we bought from buying list are mostly planned things, nothing more"): drop the Buying list bar segment, legend swatch and counts on Overview, the source tags and "On the Buying list" note in By item, and Buying list wording in hints; totals unchanged. Tier S · Done: tests, browser check.

## Paper redesign (decision 22)

- T139 BUILT · Approved by the owner 2026-12-18 with his changes: full-height right detail column for tasks, expenses and orders; habit rows aligned; habit history column on name click; taller charts scaled to their max; collapsible Tasks lists, Reflect and Money sections in the margin index. Complete the Paper concept into a comprehensive mockup of every page (owner 2026-12-18: "add other pages to the paper and make it comprehensive so I can add or make small changes"): docs/design/concepts/a-paper.html grows to cover every feature in docs/feature-map.md, including the placeholder pages (Calendar, Insights, Buying list) and panes, editors, popovers, Settings sections and empty states. Tier M · Done: owner approves, with his small changes.
- T140 BUILT · Paper foundation: design tokens (colours, type scale, spacing, radii, shadows, motion), fonts bundled locally, shared components restyled (buttons, inputs, Dropdown, chips, cards, panes, toasts). Tier L · After T139. Done: tests, browser check against the mockup on the owner's data copy.
- T141 BUILT · Paper navigation: margin notebook-tab index replaces the sidebar; page-turn transitions; reduced motion respected. Tier M · After T140.
- T142 BUILT · Paper pages: Today and Tasks (lists, smart lists, filter, Completed, empty states) and the task detail as a full-height right column (owner 2026-12-18), matching the approved mockup. Tier M · After T141.
- T144 BUILT · Paper pages: Money (Expenses, Buying list, Spending with taller charts scaled to their max, Limits) with expense and order panes as full-height right columns. Tier M · After T141.
- T145 BUILT · Paper pages: Calendar and Focus. Tier M.
- T146 IN PROGRESS (branch paper-reflect) · Paper pages: Journal, Habits (aligned rows, history column on name click) and Insights. Tier M.
- T147 BUILT · Paper pages: Settings and the shared kit leftovers (dialogs, pickers, search). Tier M.

## Mac app (decision 21)

- T133 SUPERSEDED by T169 (decision 29) · Mac app (Tauri v2): one window with Tempo's own sidebar, Dock icon, starts the bundled Tempo server against ~/…/Tempo/data/tempo.sqlite3 on a free localhost port and stops it on quit; one instance only (a second launch focuses the window); menu bar item with Quick capture (⌘⇧Enter) as a global shortcut. Unsigned build for the owner's own use. Tier L · Done: builds an .app, opens on the owner's data with a backup taken first, quit leaves no server running, README section.
- T134 QUEUED · Android app: parked by decision 21 (no public server). Revisit with an own server or a private network such as Tailscale.

## Server deployment (parked by decision 21 until an own server)

Owner goal: put Tempo on a server and use it daily. Rows T84–T95 come from the [2026-12-16 senior review](docs/reviews/2026-12-16-senior-review.md). Rust rows need a Rust toolchain on this Mac before they can be built, tested and committed.

- T123 DONE (2026-12-19, owner chose the public repo) · Push to GitHub before deploying (owner 2026-12-17): add remote `origin` https://github.com/shm19/Tempo.git, confirm the repository is private (data/, bin/ and secrets stay gitignored; scan history for secrets first), then push main. Happens just before the server deployment goes live; push itself still needs the owner's go-ahead at that moment. Tier S · Done: remote set, private confirmed, main pushed.
- T84 BUILT · Off-host backups. `scripts/backup.sh`, `tests/backup.py`, README Backups. Verified 2026-12-16 with a real throwaway compose project: snapshot, rotation, restore drill, file ownership. A host script snapshots the live database through `tempo backup`, copies it out of the volume, keeps the newest N and optionally syncs to another machine. Document cron and a restore drill. Done: script tested with a fake docker, README updated.
- T85 BUILT · Clean shutdown. `serve` stops gracefully on SIGTERM and Ctrl-C and drains in-flight requests; Docker sends SIGKILL after 10 s if a client stalls. Compose has `init: true`. Test in tests/cli.rs checks a clean exit on SIGTERM.
- T86 BUILT · Blank Telegram variables are treated as unset in `Bot::config`; CLI test in tests/cli.rs. Treat empty TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID as unset so a blank `.env` line cannot crash-loop the server. Done: Rust test.
- T87 BUILT · Reverse proxy guide. README has Caddy and nginx config; the requirement of a correct Host header is explained. Exact nginx and Caddy config that keeps the Host header, allows 20 MiB uploads, adds HSTS. Done: README section.
- T88 BUILT · `store::immediate` opens every write transaction (store, `done`, bot) with IMMEDIATE behaviour; test blocks a second connection behind a writer. Use IMMEDIATE write transactions so web, bot and CLI writes wait instead of failing with SQLITE_BUSY_SNAPSHOT. Done: Rust test with two connections.
- T89 BUILT · Bearer token compared with `subtle` in constant time; failed authentication logs peer IP, X-Forwarded-For and path to stderr, never the token; test covers right and wrong tokens. Auth hardening. Constant-time token compare, log failed authentication with IP and path. Done: Rust tests for right and wrong token.
- T90 BUILT · CSP and nosniff on every response through one outer middleware; policy lists self, blob: for images and media, inline styles, frame-ancestors none; test covers `/` and `/api`. Browser check of media still due. Security headers on static responses: CSP with frame-ancestors 'none'. Done: Rust test and the app still loads media.
- T91 BUILT · `umask(0o077)` at process start (libc, unix); `store::migrate` uses `PRAGMA user_version` (version 1 adds the items.version column only when a pre-versioning database lacks it and stamps existing databases; newer databases are refused before any DDL); tests on fresh, old, stamped and newer databases (the newer one is refused before any change); a current database takes no write lock on open. umask 077 for -wal and -shm files and `PRAGMA user_version` migrations. Done: Rust test on a fresh and an old database.
- T92 BUILT · Deployment polish. Rebuild with the dated debian pin is not yet verified: Docker Hub returned 429 Too Many Requests on 2026-12-16; run `docker compose build` once before going live. Unauthenticated `/healthz`, `tempo health` subcommand and compose healthcheck, base images pinned (node 22.21.1, rust 1.100.0, debian bookworm-20261123-slim), json-file log rotation 10m x 3, TZ required, one-line request log (method, path, status, ms; no query; /healthz not logged). Verified 2026-12-16 with a throwaway compose project: healthy after up, `compose stop` in 0.14 s with exit 0. Unauthenticated /healthz with a compose healthcheck, pinned base images, TZ required, request logging. Done: `docker compose up` reports healthy.
- T94 BUILT · The database lock recovers with `PoisonError::into_inner`; test poisons the mutex and a later request succeeds. A poisoned database mutex must not leave the server returning 500 forever. Done: Rust test.
- T95 BUILT · Added tests: Origin mismatch 403 and matching write 200, media download needs the token, CLI backup then list from the snapshot (Bearer, concurrent-writer and healthz tests came with T88, T89, T92). Tests for the internet-facing surface: correct and wrong Bearer token, Origin/Host mismatch, media download auth, concurrent writers, CLI backup and restore.
- T83 BUILT · Project-slim audit done 2026-12-17: [report](docs/reviews/2026-12-17-project-slim.md). Cleanup groups are rows T93 and T96–T100.
- T96 QUEUED · Slim group A: delete the look-only tests and merge duplicate clusters listed in the slim report, remove dead CSS (`.pl-row`, `.moreAt`, `.repeatDays`) and stray exports. Add "no tests of look, no duplicate tests" to CLAUDE.md. Done: `npm run ci` green, ~115 lines fewer.
- T97 QUEUED · Slim group B: gzip and long-lived cache headers for hashed `/assets/*`. Done: Rust header test, app loads in the browser.
- T93 QUEUED · Slim group C (was LATER): conditional `/api/items` poll so an unchanged refresh returns 304. Done: tests that the response equals the full list and changes after web, bot and CLI writes, delete and restore. After T97.
- T98 QUEUED · Slim group D: kind-filtered `items()` uses the `by_kind_date` index. After T93.
- T99 QUEUED · Slim group E: split `Workspace`, `Editor` and `Planner` into smaller components and hooks without behaviour change. Done: tests green, every page checked in the browser.
- T100 WAITING ON OWNER · Slim group F: park the pointer spotlight and magnetic buttons, drop `/api/summary`, and decide Telegram, per the owner's answers. Tag `parked/<feature>` first and record each in docs/decisions.md.

## Offline editing and calendar sharing

- T77 BUILT · Keep pending editor changes and new attachments in the open tab during network loss. Retry on reconnect. Offer a separate task or journal copy on conflict without overwriting the other version.
- T78 BUILT · Private outbound iCalendar snapshot for open scheduled tasks. Preserve floating wall times, unique event IDs and all-day dates. Exclude descriptions and personal logs.

## Retired

- T5 RETIRED by T69 · Foreground app tracking removed.
- T19 RETIRED · Keep the current Journal list and editor. No card switch, view preference or additional context menu. T70 provides the editable template for new entries.
- T17 RETIRED by T70 · Standalone Notes cards, list and context actions.

## Built · Workspace and infrastructure

- T1 BUILT · Private SQLite store, Rust API, media, export, CLI and Telegram
- T2 BUILT · Today, lists, tasks, habit check-ins, Journal, task descriptions, voice and images. Earlier standalone notes remain accessible through Journal.
- T3 BUILT · Calendar, focus sessions and weekly insights
- T4 BUILT · Manual activity, rules, reminders and device setup
- T7 BUILT · Package an Apple Silicon launch command and self-hostable build with database backup instructions.
- T8 BUILT · Reject stale deletes and preserve newer recordings across devices.
- T9 BUILT · Collapse the left sidebar into a desktop icon rail, remember preference and preserve the phone drawer.
- T21 BUILT · Shared segmented controls across Calendar, Focus, Insights and task scheduling. Shared dialog focus and picker positioning. Verified keyboard, touch, dismissal and focus return. Existing alerts, confirmations and editor media controls already share implementations.
- T10 BUILT · Shared dropdown for all pickers with consistent styling, keyboard control and accessible labels.
- T20 BUILT · Extend the shared task scheduling calendar to deadlines, Journal, Activity and Calendar navigation. Task details and the T13 menu already share it. Support keyboard and touch, clearing optional dates and local dates without timezone shifts. Replace native date and time fields everywhere including habits, settings and reminders.
- T62 BUILT · Replace browser discard and delete prompts with a shared accessible confirmation dialog. Show consistent success and error alerts for changes.
- T65 BUILT · Autosave valid edits and settings, flush when switching records, keep failed drafts for retry and eliminate routine discard prompts.
- T79 BUILT · Switch workspace search to ⌘F or Ctrl+F, remove the sidebar entry, add an illustrated empty state and underline ordinary text fields.
- T16 BUILT · Open title search with ⌘F or Ctrl+F from any page. Group tasks, lists, habits, journal entries and earlier notes by type. Enter opens the selection, Escape restores focus. Keep the header clear.
- T72 BUILT · Remove global header search and add controls, move refresh beside sidebar status and remove Day overview. Preserve keyboard capture.
- T73 BUILT · Remove the Today mood prompt and keep mood selection in Journal.

## Built · Tasks and capture

- T81 BUILT · Remove the Schedule button beside Filter in Today and task lists.
- T6 BUILT · Optional task text parsing with preview and editable dates, time, reminder, deadline and duration. Preserve literal text when disabled.
- T11 BUILT · Task priority on capture, edit, task lists and calendar. Persist and validate values and sort within groups. High, Medium, Low or None. Keep pinned tasks first.
- T12 BUILT · Extend the task pane’s Delete placement to the remaining editors with a header overflow menu with a labeled action and confirmation.
- T13 BUILT · Right-click or tap task actions to reschedule, set priority, move, pin, add checklist items, start focus, duplicate or delete. Match the supplied date actions and flag strip. Include keyboard and phone access. Ordinary click opens the editor. Confirm deletion.
- T44 BUILT · In Settings, let me choose the default priority, scheduled date and list for new tasks. Use shared controls. Persist preferences across restarts, resolve relative dates at capture time, and let explicit choices and parsed dates override defaults. Preserve existing tasks and due dates. If the preferred list disappears, fall back to Inbox. Verify quick capture and full creation.
- T45 BUILT · Choose, change or clear an optional list emoji with a shared keyboard and touch picker. Show it in navigation and list selectors. Preserve the list name and existing task associations across reloads.
- T46 BUILT · Use the same picker for tasks. Show the saved emoji in task rows, editor and Calendar. Support removal and keep titles searchable without the emoji.
- T47 BUILT · Fast capture anywhere in Tempo with ⌘/Ctrl+Shift+Enter. Focus Quick task or open it in place. Enter saves, Escape cancels without losing the underlying screen.
- T48 BUILT · Keep unfinished past scheduled tasks and past deadlines on Today with Yesterday or dated overdue labels, including after reload. Preserve original dates and hide completed carryovers.
- T49 BUILT · Filter Today, Tasks and individual lists by list, priority, status and date. Sort by date, priority, estimate or title and move a task directly between lists.
- T50 BUILT · Optional in-app sound for task reminders. Preserve Telegram reminder delivery, avoid repeated chimes and respect mute.
- T51 BUILT · Repeat tasks daily, weekly on selected weekdays or monthly. Completing an occurrence creates exactly one next task, preserving history and shifting scheduling fields. Keep this independent of habit tracking.
- T53 BUILT · Leave estimates unset on task creation and calendar moves. Preserve explicit estimates.
- T54 BUILT · Click a task to open a right-hand editor beside the list. Keep the title, notes and checklist accessible. Group time, deadline, reminder, repeat and optional duration in the date popover. Show an icon-only priority picker. Protect drafts when switching tasks.
- T55 BUILT · Stop selecting titles on open, soften field borders and retain keyboard focus cues.
- T56 BUILT · Five date actions including custom date with time and a real clear date. Search lists in a side menu. Remove row ellipses and keep touch and keyboard access.
- T64 BUILT · Drag tasks into order or another list, persist manual order and highlight the entire row on hover.
- T71 BUILT · Task title, description and inline checklist with Enter to add a row, subtle dividers and note icons on task rows.

## Built · Calendar and habits

- T22 BUILT · Calendar should fit the viewport without horizontal or vertical scrolling. Keep navigation and the entire grid visible on desktop and mobile. Use a “+N more” action for crowded days and verify six-week months and short screens. Follow the supplied calendar reference with list-colored rows, checkboxes and times, muted completions and a clear today marker.
- T60 BUILT · Share one calendar toolbar, place simultaneous entries side by side, soften dividers and remove the footer hint.
- T63 BUILT · Day and week calendar blocks show start and duration. Drag the full rectangle, resize either edge and edit duration with start time.
- T15 BUILT · Selectable dates with completion rings, habit icons, streaks and check-in circles. Open a habit for monthly history, counts, rate and log. Correct past dates within the tracking period. T57 expands the strip when space allows.
- T57 BUILT · Show more habit days on wide screens with no selection.
- T61 BUILT · Habit setup with name, icon, daily count, weekly days and count, custom interval, optional reminder hour. Respect the schedule in check-ins and stats.

## Built · Journal, activity, focus and insights

- T80 BUILT · Compact Journal list, full-height writing with small date and mood controls below the title, quieter shared media actions.
- T18 BUILT · Open earlier notes beside the Journal list. Preserve long text, attachments and unsaved edits when switching records.
- T59 BUILT · Journal pairs a compact list with a larger writing pane on desktop. T70 retained earlier notes in this layout.
- T70 BUILT · Journal with Notes-style title, date and editor, shared mood dropdown and configurable question template. Remove standalone Notes navigation and creation, preserving existing notes and task notes.
- T69 BUILT · Remove Mac attention tracking and add optional hourly prompts for manual activity logging.
- T58 BUILT · Put Focus timer on the left with four overview totals and dated session history on the right.
- T66 BUILT · Focus left pane with Pomo and Stopwatch, editable work and rest durations on the clock, Start, Pause, Continue, Finish and safe discard. Keep history on the right and exclude rests and pauses from time records.
- T67 BUILT · Switch between Pomo and Stopwatch mid-session. Pause the outgoing clock and retain both timers independently through reloads without logging time on switch.
- T14 BUILT · Insights filters by list and priority. Select a day for completed tasks, focus sessions and logged activities. Compare individual habit goals, eligible days, missed dates and the previous week. T68 removed percentages from Insights.
- T68 BUILT · Replace the three Insights cards with daily focus durations. Retain time by list, daily detail, planned comparisons and habit history without percentages.

## Built · Planning and review

- T82 BUILT · Verify, document, package and tag the first stable release, v1.0.0.

- T23 BUILT · Record the outstanding requests and shared design rule. Work through queued rows one at a time in file order, verifying each before marking it built.
- T24 BUILT · Record five visual rules and thirteen interaction rules. Implementation is tracked separately in T25–T42.
- T43 BUILT · [Offline HTML review of 18 journeys](docs/journeys/review.html) with suggested priorities, editable ratings, flows, availability and export. Verified on desktop and mobile.
- T52 BUILT · Update the tracked journey review with owner feedback and verified status for the first four journeys.
- T74 BUILT · Reconcile the queue with shipped changes and the journey review. Preserve original IDs and saved ratings.

## Shared UI rule

Check existing components first. Share controls on their second use or sooner when reuse is planned. Keep styling, accessibility and interactions together. Reuse the action menu for tasks and Journal and the writing pane for Journal and earlier notes.
