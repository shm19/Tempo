# Tempo
- T1 BUILT · Private SQLite store, Rust API, media, export, CLI and Telegram
- T2 BUILT · Today, lists, tasks, habit check-ins, journal, notes, voice and images
- T3 BUILT · Calendar, focus sessions and weekly insights
- T4 BUILT · Manual activity, rules, reminders and device setup
- T5 RETIRED by T69 · Foreground app tracking removed.
- Later · Offline sync and external calendar feeds
- T6 BUILT · Optional task text parsing with preview and editable dates, time, reminder, deadline and duration. Preserve literal text when disabled.
- T7 BUILT · Package an Apple Silicon launch command and self-hostable build with database backup instructions.
- T8 BUILT · Reject stale deletes and preserve newer recordings across devices.
- T9 BUILT · Collapse the left sidebar into a desktop icon rail, remember preference and preserve the phone drawer.
- T10 BUILT · Shared dropdown for all pickers with consistent styling, keyboard control and accessible labels.

## First four journeys

- T47 BUILT · Fast capture anywhere in Tempo with ⌘/Ctrl+Shift+Enter. Focus Quick task or open it in place. Enter saves, Escape cancels without losing the underlying screen.
- T48 BUILT · Keep unfinished past scheduled tasks and past deadlines on Today with Yesterday or dated overdue labels, including after reload. Preserve original dates and hide completed carryovers.
- T11 BUILT · Task priority on capture, edit, task lists and calendar. Persist and validate values and sort within groups.
- T49 BUILT · Filter Today, Tasks and individual lists by list, priority, status and date. Sort by date, priority, estimate or title and move a task directly between lists.
- T50 BUILT · Optional in-app sound for task reminders. Preserve Telegram reminder delivery, avoid repeated chimes and respect mute.
- T51 BUILT · Repeat tasks daily, weekly on selected weekdays or monthly. Completing an occurrence creates exactly one next task, preserving history and shifting scheduling fields. Keep this independent of habit tracking.
- T22 BUILT · Calendar should fit the viewport without horizontal or vertical scrolling. Keep navigation and the entire grid visible on desktop and mobile. Use a “+N more” action for crowded days and verify six-week months and short screens. Follow the supplied calendar reference with list-colored rows, checkboxes and times, muted completions and a clear today marker.
- T15 BUILT · Weekly strip, clean habit rows, right panel with editable monthly history, stats and log as shown in the supplied designs.
- T52 BUILT · Update the tracked journey review with owner feedback and verified status for the first four journeys.

## Task detail first

- T53 BUILT · Leave estimates unset on task creation and calendar moves. Preserve explicit estimates.
- T54 BUILT · Click a task to replace the overview with a right-hand editor. Keep the title, notes and checklist accessible. Group time, deadline, reminder, repeat and optional duration in the date popover. Show an icon-only priority picker. Protect drafts when switching tasks.
- T13 BUILT · Right-click or tap task actions to reschedule, set priority, move, pin, add checklist items, start focus, duplicate or delete. Match the supplied date actions and flag strip. Include keyboard and phone access.

## Current layout revisions

- T55 BUILT · Stop selecting titles on open, soften field borders and retain keyboard focus cues.
- T56 BUILT · Five date actions including custom date with time and a real clear date. Search lists in a side menu. Remove row ellipses and keep touch and keyboard access.
- T57 BUILT · Show more habit days on wide screens with no selection.
- T58 BUILT · Put Focus timer on the left with four overview totals and dated session history on the right.
- T59 BUILT · Share a one-third list and two-thirds editor for Notes and Journal. Preserve writing, mood, dates, media and reminders.
- T60 BUILT · Share one calendar toolbar, place simultaneous entries side by side, soften dividers and remove the footer hint.
- T61 BUILT · Habit setup with name, icon, daily count, weekly days and count, custom interval, optional reminder hour. Respect the schedule in check-ins and stats.
- T63 BUILT · Day and week calendar blocks show start and duration. Drag the full rectangle, resize either edge and edit duration with start time.
- T64 BUILT · Drag tasks into order or another list, persist manual order and highlight the entire row on hover.
- T65 BUILT · Autosave valid edits and settings, flush when switching records, keep failed drafts for retry and eliminate routine discard prompts.

## Later journeys

- T44 BUILT · In Settings, let me choose the default priority, scheduled date and list for new tasks. Use shared controls. Persist preferences across restarts, resolve relative dates at capture time, and let explicit choices and parsed dates override defaults. Preserve existing tasks and due dates. If the preferred list disappears, fall back to Inbox. Verify quick capture and full creation.
- T45 BUILT · Choose, change or clear an optional list emoji with a shared keyboard and touch picker. Show it in navigation and list selectors. Preserve the list name and existing task associations across reloads.
- T46 BUILT · Use the same picker for tasks. Show the saved emoji in task rows, editor and Calendar. Support removal and keep titles searchable without the emoji.
- T12 BUILT · Extend the task pane’s Delete placement to the remaining editors with a header overflow menu with a labeled action and confirmation.
- T20 BUILT · Extend the shared task scheduling calendar to deadlines, Journal, Activity and Calendar navigation. Task details and the T13 menu already share it. Support keyboard and touch, clearing optional dates and local dates without timezone shifts. Replace native date and time fields everywhere including habits, settings and reminders.
- T62 BUILT · Replace browser discard and delete prompts with a shared accessible confirmation dialog. Show consistent success and error alerts for changes.
- T14 BUILT · Insights by list and priority, daily activity detail, charts and per-habit eligible days, misses and comparison.
- T66 BUILT · Focus left pane with Pomo and Stopwatch, editable work and rest durations on the clock, Start, Pause, Continue, Finish and safe discard. Keep history on the right and exclude rests and pauses from time records.
- T67 BUILT · Switch between Pomo and Stopwatch mid-session. Pause the outgoing clock and retain both timers independently through reloads without logging time on switch.
- T68 BUILT · Replace the three Insights cards with daily focus durations. Retain time by list, daily detail, planned comparisons and habit history without percentages.
- T69 BUILT · Remove Mac attention tracking and add optional hourly prompts for manual activity logging.
- T70 BUILT · Journal with Notes-style title, date and editor, shared mood dropdown and configurable question template. Remove standalone Notes navigation and creation, preserving existing notes and task notes.
- T71 BUILT · Task title, description and inline checklist with Enter to add a row, subtle dividers and note icons on task rows.
- T72 BUILT · Remove global header search and add controls, move refresh beside sidebar status and remove Day overview. Preserve keyboard capture.
- T73 BUILT · Remove the Today mood prompt and keep mood selection in Journal.
- T16 QUEUED after T14 · Search titles across notes, tasks, habits and lists with ⌘K or Ctrl+K. Group matches by type, open the selection with Enter and dismiss with Escape.
- T17 RETIRED by T70 · Add a Notes list view alongside cards. Show title, date and a note preview. Offer the same context actions in both views by right-click or a touch-friendly menu.
- T18 BUILT via T59 · Open Notes in a right-hand writing pane alongside the list instead of a modal. Keep long text scrollable, attachments accessible and unsaved edits safe when switching entries.
- T19 PARTIAL via T59, cards and context actions after T17 · Give Journal the same list and card views, date and text previews, right-click and touch actions, and side editor as Notes. Keep the entry date, mood, media and reminder workflow intact.
- T21 QUEUED after T19 · Audit existing screens for repeated UI and consolidate remaining duplicates. Check appearance, keyboard use and mobile behavior across callers.
- T23 BUILT · Record the outstanding requests and shared design rule. Work through queued rows one at a time in file order, verifying each before marking it built.

- T43 BUILT · [Offline HTML review of 18 journeys](docs/journeys/review.html) with suggested priorities, editable ratings, flows, availability and export. Verified on desktop and mobile.

## Shared UI rule

Apply this to every row now. Check for an existing component first. Extract a shared component at the second use or sooner when reuse is planned. Keep styling, accessibility and interactions in one place. Reuse the action menu across tasks, notes and journal, and the writing pane across notes and journal.

## Acceptance details for the queue

- T11 BUILT · High, medium, low and none with distinct flags. Existing tasks default to none. Keep pinned tasks first.
- T13 BUILT · Quick dates include today, tomorrow, next week and a date picker. Keep ordinary click for editing. Confirm deletion.
- T14 BUILT · Select a day to see completed task titles, focus sessions and logged activities. Show time by list and clearly label which charts respond to filters. Explain habit percentages with check-ins out of eligible days, missed dates and the previous week.
- T15 BUILT · Seven selectable days with completion rings. Each habit row has an icon, total days, streak and separate check-in circle. Select the name to open the right pane. Show monthly count and rate, lifetime count, current streak and a log. Navigate to previous months and add or undo check-ins. Exclude future dates and days before tracking started.

## Final design pass

- T24 BUILT · Record the 13 interaction rules and five visual rules below. Start implementation only after all preceding feature rows, through T22, are verified.

Work in order through shared components. Each row gives the behavior to check in the running app. Respect reduced motion throughout and keep controls usable by keyboard and touch.

- T25 QUEUED after T21 · Concentric corners. Set the inner radius to max(0, outer radius − padding). Verify 24px around 16px padding produces 8px inside.
- T26 QUEUED after T25 · Use shared spacing tokens in multiples of 4px for margins, gaps and padding.
- T27 QUEUED after T26 · Give raised surfaces a soft ambient shadow, tight contact shadow and subtle top edge. Example shadow geometry is 0 24px 48px -12px, 0 2px 4px and inset 0 1px 0 with low-opacity white.
- T28 QUEUED after T27 · Lighten dark surfaces as elevation rises. Reference colors are base #090909, primary #181818, elevated #27272A and overlay #3F3F46. Check text contrast on each.
- T29 QUEUED after T28 · Aim for 60% background, 30% cards and structure, 10% accent for actions and selected states. Keep priority and status cues distinguishable.
- T30 QUEUED after T29 · Make motion interruptible from the outset. Reversing or retargeting midway must continue immediately from the visible state without jumping or queuing. Repeat this check on every subsequent interaction.
- T31 QUEUED after T30 · Buttons scale from 1 to 0.96 on press and spring back on release or cancellation.
- T32 QUEUED after T31 · Slide the active tab highlight while animating its width. Test rapid switches between short and long labels.
- T33 QUEUED after T32 · Count from the displayed number to the new value on changes, including decreases. Verify the exact final value after rapid updates.
- T34 QUEUED after T33 · Expand cards in place from their current bounds. Preserve the user's position on collapse.
- T35 QUEUED after T34 · On desktop with a mouse, let magnetic buttons lean toward the pointer by at most 10px. Return to rest on exit and keep the hit area stable.
- T36 QUEUED after T35 · Center the spotlight precisely under the cursor, including after scrolling. Clear it on pointer exit.
- T37 QUEUED after T36 · Morph icons between states. Use a ±45° rotation over 300ms where appropriate and verify reversal.
- T38 QUEUED after T37 · Reveal expanding button labels on hover and :focus-visible. Keep accessible names available throughout and provide a touch equivalent.
- T39 QUEUED after T38 · Forward navigation enters from the right and backward navigation from the left. Check both directions in Calendar and habit history.
- T40 QUEUED after T39 · Animate sorted rows from their old positions to their new ones. Track rows by identity and preserve keyboard focus.
- T41 QUEUED after T40 · Move neighboring items aside during dragging, before drop. Restore the original order on cancellation.
- T42 QUEUED after T41 · Animate deleted items out. Undo must restore the actual item and animate it back into its original position. Verify the restored data survives reload.
