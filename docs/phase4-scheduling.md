# Phase 4 — Intelligent Daily Scheduling Engine

Phase 4 adds a deterministic, offline-first **Plan My Day** engine to DayFlow.
It proposes a schedule; it never mutates tasks until the user explicitly
chooses **Apply schedule**.

## How to use

1. Open **Today** and choose **Plan my day**.
2. Optionally add activities in plain words, one per line:

   ```text
   Gym at 5 PM for 1 hour.
   Read for 30 minutes.
   Complete project documentation for 2 hours.
   Buy groceries for 45 minutes.
   Study Kubernetes for 1 hour.
   Attend meeting at 11 AM for 30 minutes.
   ```

   An explicit time ("at 5 PM") creates a **fixed** draft. A duration-only
   activity is **flexible** and can be placed by the engine.
3. Select **Generate plan** and review the proposed timeline, conflicts,
   and unscheduled activities.
4. Choose **Apply schedule** to persist approved changes, **Regenerate** to
   rebuild the proposal, or **Cancel** to discard it. **View unscheduled**
   jumps to pending work and explains what did not fit.

**Settings → Intelligent scheduling** controls availability, working days,
periods, lunch, breaks, buffers, focus periods, workload limits, priority and
deadline behavior. Preferences are stored in `localStorage` under
`dayflow:scheduling-preferences`.

## Architecture

The engine lives in `src/lib/scheduling/` and is independent of React:

| Module | Responsibility |
| --- | --- |
| `scheduler.ts` | Orchestrates planning, reserves fixed work, allocates flexible work, produces the review result |
| `availability.ts` | Builds working windows, removes lunch/past time, computes free slots |
| `prioritization.ts` | Deterministic priority/deadline/duration ranking and preferred periods |
| `deadline.ts` | Deadline urgency and same-day cutoff evaluation |
| `breaks.ts` | Short/long break decisions, natural-rest detection, break blocks |
| `conflicts.ts` | Fixed overlaps, availability warnings, deadline and capacity conflicts |
| `time.ts` | Half-open interval math, overlap, subtraction, merging and formatting |
| `preferences.ts` | Defaults, sanitization, working days and next-working-day suggestions |
| `activity-parser.ts` | Adapts the existing Phase 3 NLP parser into reviewable draft tasks |
| `index.ts` | Public engine API |

Shared models live in `src/types/scheduling.ts`. The engine accepts tasks and
preferences and returns a complete `SchedulingResult`:

```ts
planDay({
  dateKey: "2026-01-05",
  tasks,
  preferences,
  nowMinutes: 9 * 60,
  draftTaskIds,
});
```

React integration is limited to `use-scheduling-preferences.ts`,
`plan-my-day-modal.tsx`, `scheduling-settings.tsx`, the dashboard timeline, and
the task store's atomic `applyTaskSchedules()` / `addTasks()` operations.
The task list remains the single source of truth; applying a proposal updates
existing records by id and never creates duplicates.

## Algorithm

All intervals are local wall-clock minutes and half-open `[start, end)`.
Touching endpoints do not overlap. No network, AI service, or randomness is
used, so identical inputs produce identical proposals.

1. **Filter** active tasks for the selected date.
2. **Classify** fixed vs. flexible tasks. Phase 1–3 records and completed
   activities are treated as fixed to preserve existing behavior.
3. **Calculate hard availability** by intersecting daily hours with enabled
   morning/afternoon/evening periods, removing lunch, and (for today) time
   that has already passed. Preferred working hours are a soft score.
4. **Reserve fixed intervals** exactly as requested. Fixed activities are
   never moved or shortened.
5. **Rank flexible tasks** using deadline urgency (when deadline-sensitive
   mode is on), priority, deadline, duration, and stable title/id tie-breakers.
6. **Generate candidate starts** at the earliest free cursor and at the start
   of each preferred period. A candidate must fit wholly within an available
   gap and before the task's deadline.
7. **Score candidates** for preferred period, focus period, preferred working
   hours, exact gap fit and earlier placement. The highest score wins;
   ties resolve by earliest start and stable slot order.
8. **Insert breaks** when the next session would exceed maximum consecutive
   work. A long break is used after the configured focus threshold. Existing
   natural gaps and scheduled activities satisfy the need for rest and are
   not given redundant breaks.
9. **Reserve the buffer** after placed activities, then recompute free slots.
10. **Report** unscheduled work, fixed overlaps, deadline/capacity conflicts,
    outside-hours activities and non-working days with plain-language
    suggestions. Unscheduled tasks are never deleted, shortened, or silently
    moved to another day.

## Example

Preferences: Monday, 09:00–18:00; morning 09:00–12:00, afternoon
13:00–17:00, evening 17:00–21:00; lunch 13:00–14:00; 90-minute focus limit;
10-minute break; 5-minute buffer.

| Time | Activity | Type |
| --- | --- | --- |
| 09:00–11:00 | Complete project documentation | Flexible |
| 11:00–11:30 | Attend meeting | Fixed |
| 11:30–12:00 | Read | Flexible |
| 13:00–14:00 | Lunch break | Protected |
| 14:00–15:00 | Study Kubernetes | Flexible |
| 15:05–15:15 | Short break | Automatic |
| 15:15–16:00 | Buy groceries | Flexible |
| 17:00–18:00 | Gym | Fixed |

The 2-hour documentation task is not shortened to fit a smaller gap: the
algorithm ranks it first and reserves a full 120-minute opening. The meeting
and gym keep their exact requested times.

## Conflict behavior

- **Fixed overlap:** "Doctor (14:00–15:00) overlaps Call (14:30–15:30)."
  Both times are preserved; the user is asked which to move.
- **Deadline capacity:** a 2-hour task due at 10:00 with only 09:00–10:00
  available is reported as needing 2h but having 1h before the deadline.
  It is not scheduled past the deadline.
- **Unscheduled work:** no gap, non-working day, passed deadline, daily
  workload limit and invalid duration each produce a specific reason and a
  practical suggestion. Applying a proposal saves unscheduled drafts as
  pending tasks so quick-entry work is not lost.
- **Fixed outside hours:** a warning is shown, but the fixed activity stays
  at its requested time.

## Dashboard integration

- A prominent **Plan my day** action sits beside **Add activity**.
- The daily timeline labels free gaps as **Available** only when they fall
  inside configured working hours and meet the minimum gap setting.
- Applying updates timeline blocks, upcoming activity, overview cards,
  priorities, day sections, and completion/availability statistics through
  the existing `useTasks()` store.
- The review dialog shows total considered, scheduled, unscheduled, allocated
  time, remaining free time, conflicts, utilization and break time. Every
  block includes the reason for its placement.

## Verification

```bash
npx tsc --noEmit
npx tsx scripts/phase4-check.ts
npm run build
```

`scripts/phase4-check.ts` exercises the example schedule, fixed-time
preservation, no-overlap guarantees, deterministic output, tight deadlines,
fixed overlaps, non-working days, and automatic break insertion.

## Known limitations

- Planning targets one selected day at a time. Automatic rollover to another
  day is intentionally deferred to Phase 5; only a suggested date is shown.
- The engine does not split a single task into multiple sessions. It keeps
  the full duration and reports the task as unscheduled when it cannot fit.
- Travel time, calendar accounts, reminders and recurring activities remain
  outside this phase.
- Availability is based on the locally stored DayFlow tasks; external
  calendars are not imported.
- Drag-and-drop editing of the proposed timeline is not included; users can
  regenerate, edit tasks in the existing form, or apply the proposal.

## Screenshots

- `docs/screenshots/phase4-plan-my-day-light.png` — review dialog in light
  theme.
- `docs/screenshots/phase4-plan-my-day-dark.png` — review dialog in dark
  theme.
- `docs/screenshots/phase4-settings.png` — scheduling preferences.