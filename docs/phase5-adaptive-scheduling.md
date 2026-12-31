# Phase 5 — Drag & Drop, Running-Late Adjustments & Carryover

Phase 5 extends the existing DayFlow task model and Phase 4 scheduling engine
with adaptive scheduling. Every operation is local, deterministic and
review-first: proposals never mutate tasks until the user applies them.

## Capabilities

### Interactive timeline rescheduling

- Drag any non-completed activity by its grip handle to a new timeline slot.
- Drop targets snap to the configurable **15- or 30-minute** interval from
  Scheduling Settings.
- A floating destination preview shows the exact start/end and whether the
  slot is valid, invalid, or requires flexible-work reflow.
- Available windows, protected lunch and fixed commitments are checked before
  a drop is accepted.
- Fixed activities require an explicit confirmation and are never moved by
  automatic reflow.
- Mouse, touch (250 ms hold to avoid scroll accidents) and keyboard input are
  supported through dnd-kit. Keyboard users can focus a task and press
  **Alt + ArrowUp / ArrowDown**, or use the **Reschedule** dialog.
- The task details dialog and Tasks page expose **Reschedule**, with:
  Move to Tomorrow, Move to Next Week, Choose Date, Change Start Time and
  Change Duration.

### Schedule reflow

A manual move or delay can displace flexible work. `proposeTaskMove()` builds a
proposal by:

1. Keeping the requested activity's duration.
2. Pinning the moved activity and every unaffected activity.
3. Detecting fixed-activity, working-hour, lunch and deadline conflicts.
4. Asking the Phase 4 engine to re-place only displaced flexible activities.
5. Reporting any work that no longer fits instead of silently dropping it.

The review dialog shows original and proposed timelines, each affected task,
conflicts, unscheduled work, Apply Changes, Cancel and Restore Previous
Schedule (discard the unapplied proposal).

### I'm Running Late

**I'm running late** is available on the dashboard and timeline. Users select
15/30/45/60 minutes or a custom delay and anchor it to the current time or a
selected activity.

`proposeRunningLateAdjustment()` keeps fixed activities and in-progress work
in place, preserves flexible-task order, and moves each affected task only as
far as required around fixed commitments, lunch, breaks, buffers and working
hours. It is not a uniform shift. The preview includes:

- original and proposed schedules
- affected and unchanged activity counts
- tasks that no longer fit
- deadline and overlap conflicts
- remaining free time
- Apply Adjustments, Cancel, Regenerate Schedule, and (when needed) a
  carryover action that finishes the adjustment after moving the work

### Automatic task carryover

`evaluateCarryoverCandidates()` identifies incomplete work from the selected
day that has run past its scheduled time. A running-late proposal can also
explicitly send its unscheduled work to carryover.

`previewCarryover()` allocates each task against the destination day and
`executeCarryover()` updates the existing task record. It preserves title,
description, priority, category, duration, notes, status and deadline while
recording:

- original scheduled date
- last carried-from date
- carryover timestamp
- reason
- carryover count

A repeated or stale action is ignored because the task must still be open and
still on the recorded source date. No duplicate task is created.

The carryover dialog supports Carry to Tomorrow, Choose Another Date, Apply
Carryover and Cancel. Deadline warnings require explicit acknowledgement; the
deadline itself is never changed.

### Schedule history and recovery

`dayflow:schedule-history` stores up to 100 local change batches. Each batch
contains original/updated times, date of change, reason, source, and the
before-state of affected task records. Sources are:

- drag & drop
- manual reschedule
- running late
- carryover
- restore

The Schedule History dialog can restore a previous schedule, creating a new
history entry. Restore updates the same task records, does not recreate deleted
tasks, and does not undo completion status.

## Data model extensions

`DayTask` gains optional, backwards-compatible fields:

```ts
carryover?: {
  originalDate: string;
  lastCarriedFromDate: string;
  carriedAt: string;
  reason: string;
  count: number;
} | null;

lastScheduleChange?: {
  source: "manual-drag" | "manual-reschedule" | "running-late" | "carryover" | "restore";
  at: string;
  reason: string;
  delayMinutes?: number;
} | null;
```

Phase 1–4 records remain valid; sanitization preserves these fields when
present and defaults them safely when absent. The only new scheduling
preference is `snapInterval: 15 | 30`.

## Reusable scheduling modules

| Module | Responsibility |
| --- | --- |
| `movement.ts` | Snapping, move validation, displacement detection, reflow proposals |
| `delay.ts` | Delay-anchor handling, order-preserving flexible adjustment |
| `carryover.ts` | Candidate evaluation, destination-day allocation, duplicate-safe execution |
| `history.ts` | Local change batches, before-state snapshots and restoration |
| `change-utils.ts` | Proposal markers, history/application preparation |
| `slots.ts` | Shared free-slot and busy-interval helpers |

UI modules live in `src/components/scheduling/`; the task store exposes
`applyTaskScheduleMutations()` for atomic approved updates.

## Manual verification

1. Open **Today** and drag a flexible activity by its handle. Verify the
   destination preview and 15-minute snap, then drop on a free slot. Review
   the original/proposed comparison and apply. Refresh — the move persists.
2. Drag onto a fixed meeting. Verify the invalid state and conflict message;
   the fixed meeting does not move.
3. Drag onto another flexible activity. Verify the reflow preview and apply
   only after reviewing all affected activities.
4. Focus a task and press **Alt + ArrowDown**. Verify the same review flow.
   On a touch device, confirm a short tap does not start a drag.
5. Open a task's details → **Reschedule**. Try Move to Tomorrow, Move to Next
   Week, Choose Date, start-time and duration changes.
6. Click **I'm running late**, select 30 minutes and an anchor activity. Verify
   fixed commitments stay put, flexible work is not all shifted blindly, and
   the preview appears before applying. Apply and refresh.
7. Use the carryover banner (or carryover from a delay proposal) to review
   Carry to Tomorrow, Change Date, deadline warnings and Apply Carryover.
   Refresh and confirm only one task record exists with its carryover badge.
8. Open **History** and restore a previous change. Verify affected tasks return
   to their prior times and a restore entry is added.
9. Toggle light/dark themes and mobile widths; verify controls remain usable
   without relying on drag.
10. Run `npx tsc --noEmit`, `npm run lint`, `npx tsx scripts/phase5-check.ts`
    and `npm run build`.

## Known limitations

- Reflow adjusts flexible activities to new slots; it does not split tasks into
  multiple sessions.
- Carryover handles one source day per bulk operation. Older overdue work can
  be moved individually through the Reschedule dialog.
- Running-late suggestions are deterministic and local; they do not account
  for travel time or external calendars.
- History stores the latest 100 batches on the current device. It is not a
  cross-device synchronization mechanism.
- Restored tasks that were deleted are intentionally not recreated.

## Screenshots

- `docs/screenshots/phase5-timeline-drag.png`
- `docs/screenshots/phase5-running-late.png`
- `docs/screenshots/phase5-carryover.png`
- `docs/screenshots/phase5-history.png`