# Decisions · Navigation, Today, tasks and lists

Append-only. The [index](../decisions.md) shows which are still active.

## D5

Browser parsing is optional, runs locally in English and can be disabled per browser. Journal prompts are displayed inside the open app, with optional Telegram delivery.

## D13

Navigation and Activity (2026-12-17). The sidebar is Today, Tasks with the task lists nested under it as a collapsible group, Calendar, Focus, Insights, then Reflect (Journal, Habits) and Money (Expenses, Buying list, Spending); every section collapses and remembers its state. Activity is removed: Focus records the time that matters. The page, hourly check-in, Insights plan-vs-actual and CLI activity minutes go; existing activity records stay untouched in the database, and the code is tagged parked/activity first. Calendar events are tasks with a time. Tasks shows every task by default; filters are opt-in and remembered.

## D14

Today is the home page (2026-12-17). Today shows compact cards for the day: tasks due today with inline add, today's habits to tick, whether the journal is written, today's spending with the Add today status, and the active or last focus. Each card links to its full page; detailed work happens there.

## D15

Smart lists (2026-12-17). A smart list is a saved filter shown in the sidebar under Tasks beside the normal lists. Tempo starts with Tomorrow and Next 7 days; the owner creates, renames, reorders and deletes his own from any filter with "Save as smart list". Smart lists hold no tasks of their own.

## D33

Typed dates are always recognised (2026-12-28, supersedes "optional and can be disabled" in decision 5). Quick capture has no recognition switch. It has a date picker, and the last date typed or picked wins. Controls run priority, date, list.

## D34

Priority on task rows (2026-12-28). Rows show a filled flag with the word High, Medium or Low right after the name, option B of docs/design/mockups/task-priority.html, so priority reads without opening the task.

## D37

Today and Tasks split (2026-12-29, extends decisions 13, 14 and 15). The Due today smart list is removed. Tasks opens every open task, and Today covers the day, with overdue on top and the same grouping by list.

## D38

Lists are managed in the sidebar (2026-12-29). Right-click or the … button renames, moves and deletes lists and smart lists. Renaming carries tasks and saved filters along; deleting a list moves its tasks to Inbox. Inbox can only be moved.

## D42

Unticking a repeating task (2026-12-29). The next copy it made is removed when it is untouched: never edited, moved, completed or used in a focus session. A changed copy stays, and so does the copy when the repeat was turned off in the same edit. Ticking the task again makes a new copy.

## D44

Undo and redo (2026-12-30). ⌘Z and ⇧⌘Z, or the two buttons beside the Tempo name, step through the last 100 changes, additions and deletions of tasks, journal entries, habits, expenses, food, workouts and focus records made in this window. Only the fields that changed go back, and an item edited somewhere else since then is left alone with a message. Typing within three seconds counts as one step. Text fields keep their own ⌘Z while they hold text. Settings, lists and smart lists are left out, and renaming or deleting a list clears the history except deletions. The server keeps deleted items in memory for an hour, so a restart or a reload ends that. A next copy of a repeating task that was changed and put back counts as untouched (D42).

## D45

Selecting tasks (2026-12-30). Shift-click selects a range, ⌘-click one more, Shift with an arrow extends and ⌘A takes every open task on the page. The bar sets the date, priority or list, completes or deletes, and each use is one undo step. "Set a default" in the request was read as "set a date".
