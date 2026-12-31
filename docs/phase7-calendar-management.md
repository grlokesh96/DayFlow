# Phase 7 — Calendar Management, Import & Monthly Planning

Phase 7 turns the Calendar placeholder into a complete offline calendar
experience: day, week and month views; a separate calendar-event model with
recurrence; local iCalendar import/export; conflict detection; monthly goals
and reviews; filters, search and dashboard integration.

No external calendar accounts, APIs, cloud storage or backend are used.

## Calendar views

The `/calendar` route supports **Day**, **Week** and **Month** views, with
Today, Previous, Next and a date picker. The selected view and date are stored
in `dayflow:calendar-ui` and restored on the next visit.

### Day view

- Hourly timeline from 5:00 AM to 11:00 PM.
- Tasks, fixed appointments, events and all-day/multi-day events.
- Free-time slots derived from the scheduling availability calculator, which
  now also subtracts calendar appointments.
- Current-time indicator.
- Upcoming activities and deadlines for the selected day.

### Week view

- Seven days, Monday-first.
- Hourly columns for all seven days.
- Multi-hour events rendered by their actual duration.
- All-day and multi-day events in a dedicated row.
- Tasks and events layered with free-time shading and a current-time marker.

### Month view

- Six-week grid including adjacent-month days.
- Event chips with category colors and recurrence indicators.
- Task counts, completed/pending indicators and deadline flags.
- Selected-day highlighting and quick navigation to any date.
- The monthly planning panel appears below the month grid.

## Calendar event model

Events are deliberately separate from tasks. Both systems keep their own
source of truth while appearing together in calendar views.

`CalendarEvent` fields include title, description, category, start/end date and
time, location, color, all-day, recurrence, exceptions, per-occurrence
overrides, reminders, notes, and optional iCalendar UID/RECURRENCE-ID metadata.

Default categories: Work, Personal, Family, Health, Education, Finance, Travel,
Important, Other. Users can create custom categories in the event form; they
are stored in `dayflow:calendar-categories`.

Event storage lives in `src/lib/calendar/events-store.ts`, a
`useSyncExternalStore` store mirroring the existing task-store pattern. All
writes go through `src/lib/storage.ts`.

## Recurrence

Recurrence uses a rule model rather than duplicated occurrence records:

- daily, weekly, monthly, yearly;
- custom interval ("every N …");
- weekly weekday selection;
- monthly day-of-month;
- monthly "first/second/third/last weekday" rules;
- end never, end on a date, or end after a number of occurrences.

`src/lib/calendar/recurrence.ts` expands only the requested visible range.
Month boundaries are handled explicitly: monthly day 31 skips shorter months,
leap years and month lengths are respected, and expansion is bounded to avoid
pathological loops.

Users can edit/delete the entire series or a single occurrence. Single
occurrences are stored as date-keyed overrides or exceptions on the same
series record, so the series remains one event record.

## Conflict detection

`src/lib/calendar/conflicts.ts` expands recurring events across the visible
range and detects:

- task/event overlaps;
- event/event overlaps;
- fixed appointments outside configured availability;
- invalid event durations.

Each conflict includes the affected time range, explanatory text, and
alternative available slots where possible. Fixed events are never moved and
no event is silently overwritten. The event form also checks conflicts while
editing.

## Scheduling integration

Fixed calendar appointments now act as hard availability constraints:

- `planDay()` reserves calendar occurrences before allocating flexible tasks.
- `calculateAvailability()` subtracts events from free slots for dashboard and
  calendar views.
- Drag-and-drop movement and reflow avoid calendar appointments.
- Running-late adjustments treat events as fixed busy intervals.
- Carryover checks the destination day's events before suggesting a slot.
- The dashboard availability card includes calendar commitments.
- Plan My Day receives calendar events directly and shows them as fixed blocks
  in the proposed timeline.

Tasks and events remain separate: an event is never converted into a task.

## iCalendar import

`src/lib/calendar/ics.ts` parses `.ics` files locally:

1. Select a file.
2. Unfold continuation lines and parse VEVENT properties.
3. Preview titles, dates, times, categories, recurrence and warnings.
4. Duplicate detection uses UID first, then title + start/end fallback.
5. Select the events to import (duplicates are disabled by default).
6. Confirm import.

Supported details:

- `DTSTART`/`DTEND` with DATE, floating local time, UTC (`Z`) and `TZID`.
- `DURATION` when DTEND is absent.
- All-day events, including iCalendar's exclusive DTEND semantics.
- Multi-day events.
- `RRULE`: FREQ, INTERVAL, COUNT, UNTIL, BYDAY, BYMONTHDAY, BYSETPOS,
  BYMONTH.
- `EXDATE` exceptions.
- Invalid/incomplete entries are skipped with warnings rather than aborting
  the whole import.

No file contents leave the browser.

## iCalendar export

Export is available for:

- the full calendar;
- the selected month;
- a selected date range;
- a single event from its details panel.

The exporter writes `BEGIN:VCALENDAR`/`VEVENT` records with UTC timestamps,
CATEGORIES, all-day DATE values, RRULE and EXDATE, plus `X-DAYFLOW-*` metadata.
Recurring series are exported once with their rule, not as thousands of
duplicates. `downloadIcs()` uses a local Blob download.

## Monthly planning

`MonthlyPlanning` includes:

- planned, completed, pending and overdue tasks;
- event and deadline counts;
- focus minutes and sessions;
- monthly completion percentage;
- monthly goals with title, description, category, target date, progress and
  status;
- monthly review: planned/completed summary, accomplishments, reflection and
  personal notes.

Monthly goals are stored once in `dayflow:monthly-goals` and are shared by the
Calendar monthly panel and the Goals page. Reviews live in
`dayflow:monthly-reviews`, one record per `yyyy-mm`.

## Filters and search

Filters are persisted in `dayflow:calendar-ui` and apply across views:

- tasks/events;
- completed/pending/overdue tasks;
- deadlines;
- recurring events;
- category multi-select;
- reset filters.

Calendar search covers event/task title, description, location, category and
notes across a two-year window around the selected date. Results are grouped by
date; selecting a result navigates to that date and opens the relevant event
or task. Global Ctrl+K page search remains available.

## Dashboard integration

A **Calendar & month** panel adds:

- today's appointments;
- the next calendar event;
- important upcoming deadlines;
- weekly event overview;
- monthly completion and focus summary.

## Persistence keys

```
dayflow:calendar-events
dayflow:calendar-categories
dayflow:calendar-ui
dayflow:monthly-goals
dayflow:monthly-reviews
```

## Manual verification

1. Open **Calendar**. Switch between Day, Week and Month, use Previous/Next,
   the date picker and Today. Refresh and confirm the view/date persists.
2. Create a timed event, an all-day event, and a multi-day event. Confirm
   correct display in all three views.
3. Edit an event and verify it updates immediately; delete it and verify it
   disappears. Confirm task records are unaffected.
4. Create a weekly recurring event. Navigate to future weeks and confirm it
   appears. Edit one occurrence, verify only that occurrence changes. Delete
   one occurrence and verify the series continues.
5. Edit/delete an entire series and confirm all occurrences change.
6. Create monthly day-31 and "first Monday" recurrences; confirm shorter months
   are skipped correctly.
7. Create a task overlapping an event. Verify a conflict appears with the
   affected time and suggested alternatives. Confirm no automatic movement.
8. Import an `.ics` file. Verify preview, duplicate detection, selection and
   import summary. Re-import and confirm duplicates are disabled.
9. Import an all-day/multi-day and a recurring event. Verify dates/times.
10. Export the full calendar, a month, a range and a single event. Re-import
    the exported file and verify the events are detected.
11. Use filters and search. Confirm results navigate to the relevant date.
12. Add a monthly goal and review, then open the Goals page and confirm the
    same goal appears.
13. Run Plan My Day with a fixed calendar appointment and verify flexible work
    is not placed over it.
14. Drag a task over an event and verify the conflict/invalid destination.
15. Use I'm Running Late and carryover with a fixed appointment and verify the
    appointment is preserved.
16. Check the dashboard calendar panel, light/dark themes and mobile layout.

## Validation commands

```bash
npx tsc --noEmit
npm run lint
npm run build
```

A temporary local script verified recurrence expansion and ICS round-trips.
No test framework or test suite was added.

## Known limitations

- Import supports iCalendar/ICS, not proprietary calendar APIs or automatic
  synchronization.
- Timezone conversion uses the browser's Intl timezone data; unusual or
  custom TZIDs fall back to local wall time with a warning.
- Recurrence expansion is bounded per view to keep the UI responsive; extremely
  long daily series are not materialized as individual records.
- Recurring events are imported as series; RECURRENCE-ID is preserved as UID
  metadata but complex detached-occurrence imports may require manual review.
- Calendar conflict suggestions are limited to slots on the same day.
- Monthly goals use the shared MonthlyGoal model; there is no separate goal
  hierarchy beyond the monthly objectives requested in this phase.

## Screenshots

- `docs/screenshots/phase7-calendar-month.png`
- `docs/screenshots/phase7-calendar-week.png`
- `docs/screenshots/phase7-calendar-day.png`
- `docs/screenshots/phase7-calendar-import.png`