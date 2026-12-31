# Phase 6 — Smart Reminders, Notifications & Focus Timer

Phase 6 extends the existing offline task store and scheduling engine with
local smart reminders, optional browser notifications and sounds, a Pomodoro
focus timer, task-linked focus sessions, and focus statistics. No backend,
authentication, cloud service, or AI dependency was added.

## Smart task reminders

Each task can hold multiple `TaskReminder` records:

```ts
interface TaskReminder {
  id: string;
  enabled: boolean;
  offsetMinutes: number;
  customTime?: string | null; // absolute local HH:mm on the task date
}
```

`DayTask` also gains optional `reminders` and `remindersUpdatedAt` fields.
Phase 1–5 records remain valid because both fields are optional and sanitized
when present.

### Configuration

Reminder controls are available in:

- the task creation dialog;
- the task editing dialog;
- the task details panel, which shows active reminders;
- the Tasks page and timeline, which show a reminder indicator.

Options include at the scheduled time, 5/10/15/30/60 minutes before, custom
minutes before, or an exact local time on the task date.

### Scheduling and deduplication

`src/lib/reminders/engine.ts` computes reminder moments from the task's current
`date` and `startTime`, so rescheduling, drag-and-drop, running-late adjustments
and carryover naturally recalculate reminder times. Custom reminder times stay
anchored to the task date.

Each delivery uses a stable key:

```text
reminder|<taskId>|<epoch-ms>
overdue|<taskId>|<date-or-once>
```

Delivered keys are persisted in `dayflow:reminder-log` for 30 days (capped at
500 entries), preventing duplicate reminders across ticks, tabs and refreshes.
Completed and cancelled tasks never produce reminders. Normal reminders only
fire within a short grace window, so expired tasks do not surprise users after
a refresh. Overdue reminders are opt-in and only apply to tasks that already
have reminder configuration.

Quiet hours suppress reminders during a user-defined window, including windows
that cross midnight.

### Delivery

`use-reminder-engine.ts` checks once per second while DayFlow is open. It
coordinates:

- in-app reminder cards (default fallback);
- browser notifications when permission is granted;
- optional locally generated sound alerts.

Each card shows the task title, schedule and priority, with **Open task**,
**Mark complete**, and **Dismiss** actions. Notification clicks navigate to the
corresponding task. Browser notifications are best-effort while DayFlow is
open; the UI explicitly notes that closed-browser delivery is not guaranteed.

## Browser notifications

`src/lib/reminders/notifications.ts` wraps the standard Notification API:

- permission is requested only when the user enables browser notifications;
- unsupported, default, granted and denied states are handled;
- denied permission is respected and explained;
- an in-app fallback remains available;
- the `tag` field plus the delivery log prevents repeated notifications;
- a test notification is available when permission is granted.

## Sound alerts

`src/lib/reminders/sound.ts` generates audio locally with the Web Audio API.
No audio files or network requests are used. Available sounds:

- Chime — three rising notes;
- Bell — a soft dual-tone bell;
- Pulse — three short rhythmic notes.

Users can preview sounds and adjust volume. Audio is primed only from user
interaction where possible; autoplay restrictions are handled gracefully. The
focus timer uses the same local audio manager, which stops previous nodes
before starting a new alert to avoid overlap.

## Notification preferences

`NotificationPreferences` are persisted under
`dayflow:notification-preferences`:

- reminders on/off;
- in-app reminders;
- browser notifications;
- sound on/off, sound selection and volume;
- default reminder offset;
- quiet hours;
- overdue policy: off, once, or daily;
- rescheduled policy: recalculate all times, or only at the new scheduled time.

Settings are sanitized on read and update without requiring a restart.

## Focus timer

The focus system is a shared provider (`FocusTimerProvider`) mounted in the
root layout, so the dashboard widget and Focus page show the same timer.

### Timer model

`ActiveFocusTimer` stores:

```ts
{
  id, phase, status, taskId,
  plannedMinutes,
  startedAt,
  targetAt,       // epoch ms — source of truth while running
  remainingMs,    // frozen while paused
  cycleCompleted,
  updatedAt
}
```

While running, remaining time is `targetAt - Date.now()`, not a decrementing
counter. A 250 ms UI tick and a `visibilitychange` refresh keep the display
accurate even after background-tab suspension. Pausing freezes the remaining
milliseconds; resuming creates a new target timestamp. State persists in
`dayflow:focus-timer` and is sanitized on load.

### Sessions and controls

Controls: start, pause, resume, reset, skip, end session. Phases include
focus, short break, long break, custom focus and custom break. Defaults are
25/5/15 minutes with a long break after 4 focus sessions. Auto-start options
and timer sound are configurable.

The next session is selected when a phase completes. Completed sessions update
the Pomodoro cycle. The linked task is never completed automatically.

### Task-linked sessions

Focus can be started from the Focus page, dashboard quick-start, task details,
or the Tasks page. The session stores `taskId`; the timer displays the task
title, priority and scheduled duration. The task remains linked through
pause/resume/skip and can be marked complete explicitly after the session.

### Custom and distraction-free sessions

Presets: 15, 25, 45 and 60 minutes, plus custom focus/break durations. The
distraction-free overlay has a large countdown, minimal controls, and an
optional subtle ambient gradient.

## Focus history and statistics

`FocusSession` records are persisted under `dayflow:focus-sessions`:

- session ID and optional task ID;
- phase/type;
- start/end timestamps;
- planned and actual minutes;
- status: completed, interrupted or skipped.

`src/lib/focus/stats.ts` computes today's focus time, today's completed
sessions, last-seven-day focus time, average completed session duration, most
productive day, and a seven-day SVG bar chart. No external analytics service
is used.

## Dashboard integration

A **Reminders & focus** panel shows:

- next reminder and upcoming reminders;
- active focus timer (compact widget);
- today's completed sessions;
- today's focus minutes;
- quick-start focus and a link to the Focus page.

The global app shell also hosts the in-app reminder center.

## Navigation

A new **Focus** route (`/focus`) appears in desktop navigation and the mobile
primary navigation. The page includes the timer, session builder, focus
settings and history.

## Persistence keys

```text
dayflow:notification-preferences
dayflow:reminder-log
dayflow:focus-preferences
dayflow:focus-sessions
dayflow:focus-timer
```

All writes go through `src/lib/storage.ts`.

## Manual verification

1. Create a task with two reminders (15 minutes before and at scheduled time),
   save, and reopen it. Confirm both are shown and editable.
2. Reschedule the task by drag-and-drop; reopen and confirm reminder labels
   still describe the selected offsets.
3. Set a reminder one minute before a task, keep DayFlow open, and verify an
   in-app card appears. Refresh after delivery and confirm it does not appear
   again.
4. Mark a task complete or cancelled and verify no further reminder appears.
5. Enable browser notifications and verify the permission prompt appears only
   after that action. Test denied/unsupported states and confirm in-app
   reminders still work.
6. Preview each sound, adjust volume, and confirm audio does not overlap.
7. Configure quiet hours and confirm reminders are suppressed in that window.
8. Open **Focus**, start a 25-minute session linked to a task. Pause, resume,
   skip, reset and end. Confirm the task is not auto-completed.
9. Start a custom focus duration and a custom break.
10. Refresh while a timer is running. Confirm the remaining time is accurate
    and the session recovers.
11. Background the tab briefly, return, and confirm the countdown reflects
    elapsed wall-clock time.
12. Complete or end a session and verify it appears in Focus History with
    planned/actual minutes and updated statistics.
13. Open distraction-free mode and verify the large countdown, minimal
    controls and ambient toggle.
14. Check the dashboard reminders/focus panel and mobile navigation.
15. Switch between light and dark themes.

## Validation commands

```bash
npx tsc --noEmit
npm run lint
npm run build
```

No test suite was added, per the Phase 6 constraints.

## Known limitations

- Browser notifications are best-effort while DayFlow is open. Browsers may
  suspend background tabs, and reliable delivery while DayFlow is completely
  closed is not claimed.
- There is no service worker or cloud push infrastructure, so reminders are
  not system-level background alarms.
- Sound depends on browser autoplay policies; a user gesture may be required.
- Focus history stores up to 1,000 sessions on the current device. It is not
  synchronized across devices.
- The focus timer reconciles elapsed wall-clock time, so time spent away from
  the device counts toward an active session unless the timer is paused.

## Screenshots

- `docs/screenshots/phase6-dashboard-reminders-focus.png`
- `docs/screenshots/phase6-task-reminders.png`
- `docs/screenshots/phase6-focus-timer.png`
- `docs/screenshots/phase6-notification-settings.png`