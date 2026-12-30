# Domain and API
Item = {id:number, version:number, kind:string, date:string, title:string, data:object}. ISO local YYYY-MM-DD civil dates. IDs assigned by SQLite. GET /api/items returns Item[]. POST /api/items takes item without id and returns Item. PUT /api/items/{id} replaces, DELETE removes. Header X-Tempo: 1 and optional Authorization: Bearer TOKEN. POST /api/media raw image or audio body with Content-Type returns {id:number}. GET /api/media/{id} returns bytes with same auth. JSON errors {error:string}.
Kinds and data fields
- task {list:string,done:boolean,completedOn?:string,icon?:string,position?:string,time?:string,minutes?:number,pinned?:boolean,steps?:{title:string,done:boolean}[],body?:string,media?:number[]}
- journal {mood?:number from 1 to 5,body:string,media?:number[]} one per date
- note {body:string,media?:number[]}
- Habit days contains unique completed dates. Optional progress maps dates to partial counts below goal (1–99 per scheduled day). Frequency defaults to daily. Weekly uses weekdays (0–6 starting Sunday). Interval uses a day count (1–365) anchored to the start date. Optional icon and habitReminder (local HH:mm) control display and in-app alerts. Changing the schedule recalculates eligible days while retaining completed dates.
- expense {amount:number whole cents,category:string,qty?:number from 1 to 999,note?:string,media?:number[]} dated on the day it was paid; amount is the total for all items
- focus or activity {time:string HH:mm,minutes:number,list?:string,taskId?:number}
- settings {journalTemplate?:string,reminder:string HH:mm or empty,breakMinutes?:number,lists?:string[],listOrder?:{name:string,slot:number}[],listIcons?:Record<string,string>,smartLists?:SmartList[],expenseCategories?:{name,icon?,limit?,warnAt?,keywords?}[],defaultDate?:string,defaultPriority?:number,defaultList?:string} singleton with date of last edit
Task due is an optional YYYY-MM-DD deadline. Task reminder is optional YYYY-MM-DDTHH:mm in the server's local time. Minutes doubles as the estimate. Web quick capture parses English locally.

The client echoes version on each PUT. A stale edit returns 409. New uploads stay in the connection's in-memory staging table for up to one hour of eligibility. A successful save promotes the bytes in the same transaction as the item. The aggregate staging limit is 160 MiB. Each attachment is capped at 20 MiB.

A parsed relative reminder retains its lead in minutes. Moving a scheduled task recomputes the reminder. A reminder set by hand stays fixed. Clearing the start time also clears any relative reminder.
DELETE /api/items/{id}?version={version} requires the current version. A stale delete returns 409 before media cleanup.
Task priority is optional. Values 0 through 3 represent None, Low, Medium and High. Missing means None.
A task may repeat daily, weekly with weekdays 0–6 starting Sunday, or monthly with a monthDay anchor. A transactional marker keyed by the completed item prevents duplicate successors across the API, CLI and bot. Dates advance from the scheduled occurrence. Completion resets checklist items on the successor. Reopening the task deletes a successor still at version 1 with no focus session; completing it again creates a new one.

An empty date on a task means unscheduled. Clearing the date removes scheduling fields including due date, reminders and recurrence, while retaining any estimate.

Manual order uses a decimal position string on the moved task. Unmoved tasks use priority, date, time and ID. A move into another list updates list and position together in the existing versioned write.

Completing an open task records the server’s local day in completedOn. Reopening clears it. A new task already checked in the editor supplies the device’s local day on its first save. Completed imports can supply a valid date or leave it unknown. Historical completions without a date remain unchanged.

Things to buy are ordinary tasks in the list named Buying list. Schema version 3 removed the older purchase kind (decision 32). Opening an older database converts it once, after writing <db>.before-v3.sqlite3 beside it. An older server refuses a newer database, so going back needs the old binary together with that copy.

POST `/api/lists/replace` renames or deletes a list in one transaction and moves its tasks and smart filters.

## Recovery and calendar identity in 1.0.0

A successful deletion copies the item and associated media to temporary in-memory SQLite tables. The notice offers Undo for 10 seconds and ⌘Z for as long as the server keeps the item. POST `/api/items/{id}/restore?version={version}` takes the deleted version. The API allows it for one hour. It restores the same ID, advances its version and respects uniqueness constraints. Restarting the process clears pending recoveries. Backups exclude this temporary state. An attachment removed by a save goes back to the staging table for an hour, outside its size limit, so undo can bring it back. PUT `/api/items/{id}/put-back` saves like a normal PUT but keeps the completion date it is given, so undoing an untick restores the original date.

GET `/api/status` returns the Telegram configuration flag and a stable calendar namespace generated once per database. Calendar exports combine this namespace with the item ID. Restoring a backup preserves the namespace. Calendar generation runs in the browser without publishing a feed.

Food recipes store servings, optional protein grams per serving, ingredients with name and amount, and ordered preparation steps. Daily food records are unique by date and hold lunch, dinner, and other protein sources. A meal snapshots its name and total protein when saved. Marking it eaten includes it in the daily total, with unknown amounts shown separately.

Workout moves store their equipment type. Workout groups store ordered move IDs, recurring weekdays, and a repeat start date. Each workout day snapshots its exercise names and equipment and stores sets, completion, and optional minutes. A rest record overrides the repeat for its date.

Automatic habits are normal records initialized once per workspace. The app derives check-ins from saved journal entries, completed workouts, expenses, or eaten home meals. Manual completion and exclusion dates persist on the habit.
