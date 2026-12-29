# Tempo features
See BACKLOG.md for features under development.

## Data and automation
- Rust service · Store records and attachments in SQLite and require a token for non-loopback listeners.
- CLI · List and complete tasks, get private daily totals, export metadata and take full snapshots.
- Telegram · Private chat commands for capture, lists and completion. Automated bot tests passed. Live delivery requires credentials.

## Text scheduling
- Quick capture · Dates, time, task estimate, due date and reminders are always recognised while typing. Controls run priority, date picker, list; the last date you typed or picked wins, and a picked date keeps the typed time. Bare month names and sun, sat or wed inside a title stay words; "at 1" to "at 5" mean the afternoon.
- Inline add · Today, Tasks and each list start with one "Add task" field and a date chip (Today on Today, none elsewhere); typed dates are recognised. Enter adds in place and keeps focus, Shift+Enter adds a description line, Undo follows. ⌘/Ctrl+Shift+Enter opens the full Quick capture form. Option/Alt+A, outside a text field, focuses the field (opening Tasks first when the page has none).
- Completed group · Each list ends with a "Completed N" group, open by default and remembered per list: ticked rows in a muted colour, newest first, completion date on the right. Unticking moves a task back.
- Parsed schedule · Open the preview to edit the time fields or the title.

## Personal workspace
- Today · The home page. Tasks card is the main column: Overdue (red) on top, then the same groups as Tasks: Pinned and one per list, each collapsible (timed tasks first by time, then priority), and a collapsed Done today, with inline Add task dated today, tick in place, Filter (Any, Overdue, Today) and Open Tasks. Side cards, each with an Open link to its full page: Habits (habits due today, one tick or one step per tap for counted habits with n/goal), Focus (minutes focused today; Start opens Focus with a Pomodoro already running; while a session runs the card shows the live clock and Open timer), Journal (Write today's entry, or Written with mood, word count and the first lines) and Spending today (today's total and count, or the quiet "Nothing added for today · No spend today" line with Undo). Cards stack under the tasks below 1100px and while a task is open. Rows outside a list show the list name; counted habits show n/goal on the tap button. Open a list, pin, complete tasks and add checklist items on Tasks.
- Tasks · Filter all tasks by list, set a date and store notes and media.
- Task details · A full-height right column (45% of the page, at least 420px) with a hairline left rule and its own scroll; the list narrows beside it. Slides in and out, still under reduced motion. Below 1020px it overlays, below 780px it fills the screen.
- Empty task lists · A calm centred state with a small muted illustration, a title and one help line; the Add task field above stays the way to add. Today: "Your day is clear". Tasks: "No tasks yet". Inbox: "Inbox is empty". A list: "No tasks in <list>" (drag a task onto it in the sidebar). A smart list: "Nothing due tomorrow" / "Nothing due in the next 7 days" (by its due filter, else "Nothing in <name>"). Nothing matches a search or filter: "No matching tasks", with Clear filter when a filter is on. Fades in, still under reduced motion.
- Journal · Select a day, rate it and write one entry with optional attachments.
- Journal → Earlier notes · Access existing standalone notes and their media.
- Habits · Create a routine and review one or two weeks of eligible dates.
- Automatic habits · Daily journal, Workout, Log spending and Eat at home tick themselves from that activity and sit in their own section labelled Updated automatically.
- Journal tags · Add #tags to an entry (Enter, comma or Add tag; earlier tags are suggested); previews show them and search finds them with or without #.

## Planning and feedback
- Calendar now and no time · In Day and Week a line and time label mark the current time on today, and hours already past are lightly shaded. Tasks scheduled for a day without an hour sit in a "No time" row on top of that day; drop a timed task there to clear its time, or click it to add one. The hours shown grow when the current time is before 08:00 or after 22:00.
- Calendar · Day, week and month views with task dragging, direct editing and recorded sessions.
- Focus · Choose a task and use Pomo or Stopwatch. Pause, continue and finish to save whole focus minutes.
- Insights · View total recorded focus time for each day. Select a bar to see its focus sessions and their time grouped by list.
- Mood by tag · Below Focus time per day in Insights: for each journal tag, the count of each mood and the number of entries, over all time, 30 or 90 days.

## Buying list
- Expenses · Money spent, grouped by day within a month. Header has the title, month picker and search across months; no tiles. A Filter button opens a popover of categories with icons and counts as checkboxes (All, Clear; default all; the button reads Filter · N categories when filtered; Esc closes; the selection is remembered on this device). A muted line says Nothing added for today with No spend today (and Undo) until today has spending or a no-spend mark.
- Add field · One field at the top, styled like the task add field: type an amount and description anywhere in one line, e.g. "lunch 9.80", and press Enter. The category is guessed from words, the expense is dated today and Undo follows. No amount opens the editor. A small Add expense button opens the editor dated today. Type ~ to pick the category from a list (it overrides the guess). Start with a count, as in 5 tuna 400, or type x5 anywhere for the number of items; the price stays the total, and the row shows 5 × the price of one. Words like yesterday, 3 days ago, last Friday or دیروز set the date, shown in the field while typing.
- Expense details · Amount (the total paid), number of items (1 to 999, shows the price of each, with ≈ when it does not divide evenly), description, date, category, note and receipt media. Delete asks first and offers Undo.
- Mac app window · Reopens in full screen when it was in full screen the last time it was closed or quit, otherwise in its last size and place. Esc closes dialogs but never leaves full screen. In full screen the page fills the screen; the toolbar and menu bar appear when the pointer reaches the top edge.
- Quick expense · ⌘/Ctrl+Option/Alt+S opens a small dialog over any page: type name, price, count, day and category in one line ("5 tuna 250 yesterday"), or use the date picker and category list; the last typed or picked choice wins. A line shows what was understood. Enter saves with an Undo notice, Esc closes and keeps the text. In the Mac app ⌥⌘S works from any other app too, and the menu bar menu has New Expense.
- Limits · Spending → Limits. Per category: icon, name (editable while unused), optional monthly limit and warn-at percent, this month's spend with Near/Over limit text, and keywords used to guess categories. New category, delete unused ones, add missing categories in use. Limits only inform.
- Spending · Money → Spending. Tabs Overview (tiles, last 6 months, top descriptions), By category (month totals, change vs previous month, limit status), Trends (one category or all across 6 months with average, limit, on-pace projection and a verdict), Weekly and By item, all counting every purchase once. Month picker and Limits link shared by all tabs.
- Weekly · Spending → Weekly. Spend per weekday for one week (Monday start, Saturday under Shamsi) stacked by category, with the week total, change vs last week and a by-category list; Previous/Next week; picking a month jumps to the last week starting in it; the week arrows move the month picker along.
- By item · Spending → By item (also reached from the order pane's See in Spending). Items are Buying list products (a renamed order stays one item) joined with expenses whose description matches any of its names, plus loose expenses grouped by name (case, spacing, Persian letter and digit variants ignored). Search covers name and category; sort by often (purchases), spent or recent. Pick one for its price per item (total divided by the number of items; an expense without a count is one item), its total and average over 6 calendar months (Shamsi months under Shamsi), monthly bars, the unit-price chart from the sixth purchase with a unit price, and a purchase list where each row opens its order or expense.
- Buying list in Expenses · Each Buying list purchase shows as an expense row and opens its order; it is never entered twice.
- Buying list · Sidebar page with a count of orders still to buy. Rows look like task rows; no tiles, category headers or sort menu.
- To buy · Rows sorted by due date then priority. Each has a task-style check (coloured by priority) that buys one unit at the estimated price with an Undo toast (no estimate opens the order to log a price), the title, "Category · 2 of 4 left", the due date (red when overdue) and a priority flag. Clicking a row opens its order.
- Add item · One field at the top ("Add an item"): Enter creates an order of quantity 1 in Other (an exact title match of a saved item reuses its product and last paid price), keeps focus and opens no pane.
- Buying list filter · Filter button with Categories (tick, All, Clear), Priority and Due (Any, Overdue, This week, No date) sections; remembered on this device; applies to To buy and Purchased.
- Purchase details · Quantity, estimated unit price, due date, priority, category (shared with Expenses), description and this order's purchases. Log partial purchases. Remove asks for confirmation and offers Undo.
- Purchased · Completed orders grouped by day within a month, 20 per page. Search covers all months.

## Settings
- Settings · One page with a left section list that follows scrolling and an autosave Saved indicator. Sections: Tasks (defaults, smart lists with the sidebar row menu, lists with icon change and New list), Calendar & dates, Focus, Reflect, Money (link to Limits), Notifications, Data. Every choice uses the shared Dropdown. Settings kept only in this browser carry a "This browser" tag.
- Reminders · Open tasks or journal from the in-app banner on any page, Focus included, or dismiss for the session.

## Conflicts
- Editor · A stale save or delete returns a conflict. The newer record and its attachments survive.

## Hosting
- Start Tempo.command · Run the packaged Apple Silicon build locally on port 4300.
- Compose · Self-host the single-user app with a persistent data volume. Verified authentication, CLI writes and persistence across container replacement on Docker Desktop.

- Sidebar toggle · The icon next to the logo or ⌘/Ctrl+B switches between the full sidebar and the icon rail, and it is remembered.
- Sidebar sections · Today, Tasks (opens every open task) with the task lists and smart lists nested beneath it (+ New list), Calendar, Focus, Food, Workout, Insights, then Reflect (Journal, Habits) and Money (Expenses, Buying list, Spending), then Settings. Lists, Reflect and Money collapse and remember it; opening a page inside a collapsed section expands it, and dragging a task shows the lists.
- Desktop sidebar · Toggle icon-only navigation at the wordmark. The browser remembers the preference. Phones keep a full-width drawer.

- Dropdown · Quick capture, editor list selection and focus use the same keyboard and touch picker.

- [Journey review](journeys/review.html) · Review the first four implemented flows, rate 18 journeys locally, filter by availability and export priorities to CSV.

- List and priority tokens · In Add task and Quick Capture, type ~ to pick a list and ! to pick a priority (filter by typing, Enter picks, Escape closes); ~Name and !high also work typed in full; tokens are removed from the saved title and the list or priority control wins if changed afterwards.
- Quick capture · Press ⌘/Ctrl+Shift+Enter to capture without leaving the current page.

- Today · Unfinished past dates and deadlines stay visible with relative labels and matching counts.

- Task priority · Set a flag during capture or editing. Rows show a filled flag and the word (High, Medium or Low) right after the task name; completed rows show it muted. Lists put higher priority first within groups and Calendar shows the flag.

- Task filters · One Filter button on Tasks, Today and each list opens a popover with Lists (tick several; hidden inside a list), Priority, Due (Any, Overdue, Today, Tomorrow, Next 7 days = today to today+6, No date; a task counts by its date, else its deadline; Today offers only Any, Overdue, Today) as compact pills, and Sort (Manual, Due date, Priority, Title, Estimate, Deadline). Tasks show all open tasks by default; active filters appear as removable chips (Overdue, Due today, Due tomorrow, Due next 7 days, No date) with Clear and a Clear filter button when nothing matches, and the choice is remembered per page and per list in this browser (lists that no longer exist are dropped). Use the list icon to move a task.
- Smart lists · Sidebar, Tasks → under the normal lists. A smart list is a saved filter (name, icon, lists, priority, due, sort) with a live open-task count; it holds no tasks. Tomorrow and Next 7 days appear until the owner changes the list (stored in settings as smartLists; the server checks names 1-60 characters and unique, ids unique and the filter shape). Open one for its tasks, a line with its filter and Edit filter, and the normal Filter on top. Filter popover → Save as smart list (name and icon) appears when a filter is active. Row menu: Rename, Edit filter, Move up, Move down, Delete (with Undo). A list name in a saved filter that is not in the lists settings is allowed and simply matches nothing; Save as smart list is offered on Tasks and on normal lists, not on Today. Inline Add task inside a smart list also takes the filter's priority, and shows the "Scheduled for…/Added to… without a date" notice when the new task falls outside the view. Inline Add task inside a smart list uses its date (Tomorrow adds for tomorrow, No date adds undated, other date filters add for today) and the first list of its filter.

- Mac notifications · The Mac app schedules macOS notifications for the next 14 days (up to 60): task reminders, habit reminders on due days not yet done, and the journal reminder on days without an entry. They arrive with the window closed. Clicking one opens the task, Habits or today's journal. Settings → Notifications has "Send a test", which opens System Settings when they are blocked. Only in the Mac app.
- Reminder sound · Opt in under Settings → Notifications for a chime while Tempo is open. Telegram delivery still uses the configured bot.

- Task editor · Repeat daily, monthly or on selected weekdays. The next occurrence inherits the checklist, deadline and reminder offsets.

- Calendar · Read compact start times with estimates in the editor. Check tasks in place, open grouped events and see the whole grid without scrolling.

- Habits · Pick a day, check off routines or open the monthly history to correct past dates and inspect eligible days and streaks.

- Estimate · Scheduling or dragging a task no longer creates a 30-minute estimate. Enter a duration only when needed.

- Task details · Click to edit beside the list. The date opens scheduling and optional duration. Valid changes save automatically. Use the flag for priority and the overflow button to pin or delete.

- Task rows · Right-click, press Shift+F10 or long-press the task title for dates, flags, subtasks, pinning, moving, focus, duplication and confirmed deletion.

- Fields · Opening a task focuses its panel. Input focus uses a subtle outline or underline.

- Tasks · Five date shortcuts, searchable Move to flyout and keyboard or long-press access. Clear leaves the task unscheduled.

- Habits · Two weeks on wide displays, one week alongside history, with the chosen day retained.

- Focus · Today and lifetime totals, dated session timeline, add and edit a session.

- Journal · Entry previews and full writing pane with mood, media and unsaved-change protection.

- Calendar · One toolbar, lighter grid, two simultaneous entries side by side, larger groups expand.

- Habits · Choose an icon, daily or weekly schedule (old custom-interval habits count as daily), check-ins per scheduled day and optional in-app reminder. Partial progress persists.

- Date and time · Shared calendar, keyboard arrows, hour and minute menus, quarter-hour shortcuts and clearing for optional fields.

- Feedback · Brief success notices, persistent error messages and shared Cancel, Discard and Delete dialogs. Quick Capture retains failed drafts.

- Calendar · Drag timed blocks in Day or Week. Resize either edge in five-minute steps or enter exact minutes beside the start time.

- Tasks · Drag rows before or after a task, onto list headers or sidebar lists. Option/Alt + arrow up or down reorders a focused task. Manual order persists.

- Autosave · valid editor changes and settings save after a short pause and flush on navigation. Failed edits stay available for retry. Quick Capture keeps unsent text in the current session until submitted.

- Settings → Tasks · Choose priority, schedule (No date, Today, Tomorrow or In 7 days) and list. Explicit choices and parsed dates win. Missing lists fall back to Inbox.

- List menu · Right-click a list or smart list in the sidebar, or use its … button, for Rename, Move up, Move down and Delete; smart lists also have Edit filter. Renaming a list moves its tasks and smart filters with it and keeps its icon. Deleting one asks first and moves its tasks to Inbox. Inbox can only be moved.
- Lists · Choose an emoji beside the name when creating or viewing a list. Automatic restores the original icon. List selectors and collapsed navigation use the same icon.

- Task details · Use the icon beside the title. Automatic removes it. Rows and Calendar display the emoji separately from searchable text.

- Editor header · Open More actions for a labeled Delete action on saved tasks, notes, journal entries, habits and focus records. Confirm before permanent removal.

- Insights · Browse weeks and filter daily focus time by list and linked task priority.

- Focus · Click the countdown to set work and rest durations. Start or skip rest after finishing a full Pomodoro. Rest and pauses are excluded from the record.

- Focus · Select either mode at any time. The other clock pauses without logging a record and can be continued after a reload.

- Habits · Habit history shows individual goals and missed dates.

- Settings → Journal template · Prefill only new entries. Journal supports an optional title and mood, date picker, text and media. Earlier notes remain available without a separate Notes page.

- Tasks · Description above the checklist. Clicking the empty part of the task detail starts writing at the end of the description. / on an empty description line adds a checklist item. Enter to add a row; one Backspace or Delete removes an empty row. A note icon identifies tasks with descriptions.

- Workspace · Refresh beside the sidebar status. Use ⌘/Ctrl + Shift + Enter for quick capture; it adds to the open list, or to the default list on other pages.
- Workspace · The current page uses the sidebar hover fill and a heavier label.

- Today · Choose a mood in Journal.

- Search · Use the touchscreen search icon or ⌘F or Ctrl+F. Search titles and text across tasks (notes and checklists included), lists, habits, Journal and earlier notes; a match inside the text shows a snippet, and each group lists at most 50. Use the arrows, Enter or Escape.

- Text fields · Search and quick capture use a single focus line. Search shows an illustrated empty state before typing.

- Journal · Compact previews, title above date and mood, full-height writing and a bottom toolbar. Journal, earlier notes and tasks share labeled voice, image and audio icons.

- View switches · Use Left and Right to cycle choices or Home and End to select the first or last in Calendar, Focus, Insights and task scheduling.

- Nested controls · Menus, segmented controls, pickers and dialogs calculate inner corners from the outer radius and padding, with a minimum of zero.

- Layout · Shared 4px spacing for margins, padding and gaps. On short screens Calendar places the overflow count alongside the date.

- Depth · Cards use a soft shadow and top highlight. Floating menus, dialogs, reminders and drawers use a stronger shadow with the same three layers.

- Paper look · Warm paper surfaces with ink text; panels, raised dialogs and overlay menus step up in paper tone (decision 22).

- Color · Ink for primary actions and terracotta for accents and the current day. Priority, warnings, calendar lists and comparison data retain distinct colors.

- Motion · Interactive colors smoothly reverse. Reduced motion disables transitions, animations and smooth scrolling.

- Motion · Buttons press to 96% and spring back on release.

- Segmented controls · The highlight follows the active button and its measured width.

- Counters · Task totals, habit stats, focus and Insights values can reverse mid-count and settle exactly. Live clocks stay exact.

- Disclosures · Earlier notes and scheduled tasks open from their current bounds and reverse on collapse in supporting browsers.

- Primary buttons · Desktop surfaces follow a mouse up to 9px while labels and hit areas stay fixed.

- Cards · A soft spotlight follows the cursor across tasks, habits, journal entries and overview cards, including during scroll.

- Motion · Sidebar, task groups, schedule sections and pickers rotate their existing arrows over 300ms.

- Attachments · Voice, image and audio labels expand on hover and focus. Touch controls retain visible captions.

- Calendar and habits · Later dates enter from the right and earlier dates from the left. Rapid navigation uses the current offset.

- Tasks · Reordering uses each visible row’s current position and preserves keyboard focus.

- Task drag · A gap opens before drop while targets stay fixed. Escape restores the original order.

- Delete · Undo each deletion for 10 seconds. The server temporarily retains deleted records and attachments in memory and restores their IDs with a new version. Reload after restoring preserves the item.

- Agent access · scripts/weekly.py compares seven completed days and suggests one change. External agents and scheduling are opt-in.

- Open editors · Pending edits and attachments stay in memory until reconnect. Conflict copies preserve both versions in Tasks or Journal → Earlier notes.

- Settings → Data · Download open scheduled tasks as a private .ics snapshot. Local times, durations and all-day dates are preserved. No personal logs or attachments are exported.

- Today and Tasks · The Filter button stays in the list header. Use the quick-add date preview or open a task to edit its schedule.
- Tasks, Buying List and Expenses · Press Enter to add from text or use the Add button to open the detail editor.

- Release · Run ./bin/tempo --version to check the binary. See CHANGELOG.md for release notes, verification, upgrade and rollback.
- Calendar system · Settings → Calendar & dates: Gregorian or Shamsi. Shamsi shows every date, picker, Calendar view, Insights period and Money month in the Solar Hijri calendar with English letters (e.g. Azar 26, 1405) and Saturday-first weeks; stored dates stay Gregorian. Under Shamsi, Monthly task repeats keep the Shamsi day of month (day 31 clamps to the month's last day and returns after short months, Esfand follows leap years, the anchor is stored with its calendar and recomputed if the setting changes; the picker reads "Monthly on day 26", and the server reads the calendar setting), and quick capture and inline add read Shamsi month names with a day and optional year, e.g. "pay rent 1 Dey" or "Azar 30 1405" (only 13xx/14xx years; a month name followed by am, pm, a colon or h is left as text).
- Settings → Focus · Focus and break length (this browser, same storage as the Focus picker) and the break suggestion threshold.
- Settings → Notifications and Data · Telegram status and commands for this Mac (no token fields), backup and CLI agent commands with copy buttons.

- Food · Plan lunch and dinner, select any date to edit meals or log protein, and count only eaten meals and logged sources. Save recipes with numbered steps. Review ingredients before sending groceries to Buying List.
- Habits · Choose an icon from the expanded emoji picker. Emoji colors are softened to match the Paper theme.
- Journal · Photo attachments appear as thumbnails. Open the full photo in a modal and close it with Escape or the close button.
- Habits · Weekly rows use a compact label. Selected weekdays are shown in habit details. Streaks skip scheduled rest days.
- Workout · Save moves and group them into weekday repeats. Record sets, weight or band resistance, and optional duration. Browse monthly training days, workout time, and exercise history.
- Habits · Daily journal, completed workouts, spending, and an eaten home meal can check in automatically. Use the same controls to override a date.
