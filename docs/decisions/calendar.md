# Decisions · Calendar, dates and time zone

Append-only. The [index](../decisions.md) shows which are still active.

## D11

Calendar system (2026-12-17). Settings offers Gregorian (default) or Shamsi (Solar Hijri). With Shamsi on, every displayed date, the shared date pickers, Calendar month views, Insights and Expenses/Spending months follow Shamsi months (Farvardin to Esfand) in English letters, and weeks start on Saturday. Stored dates stay ISO Gregorian; the choice changes display and month boundaries only.

## D18

Shamsi limits (2026-12-17, extends decision 11). With Shamsi on, "Monthly" repeats still anchor to the Gregorian day of month, and Quick Capture understands only Gregorian month names; both are queued as T125 rather than built in T112.

## D39

Calendar shows what is ahead (2026-12-29). Day and Week mark the current time and shade past hours. A task scheduled for a day without an hour is still scheduled, so it sits on top of that day. The calendar has no add button and no Unscheduled panel.

## D41

Time zone (2026-12-29). Settings offers "Same as this Mac" (default) or any IANA zone. Dates and times stay stored as plain wall times and are never converted, so a 09:00 task stays 09:00 in the zone chosen now. The web app, server and Mac reminders all read the clock through one helper each, and lint rejects reading it directly.
