# 06 — Actionable Conflict Suggestions

## Current state

- The calendar conflict panel (`calendar-page.tsx`) lists conflicts from
  the existing `detectCalendarConflicts` engine with suggested alternative
  slots rendered as inert badges.
- Applying a suggestion today requires manually opening the task, choosing
  Reschedule, and re-entering the slot.

## Proposal

- Make each suggested slot a button that opens the existing
  `RescheduleTaskModal` for the conflicted task with that date/time
  prefilled, so the existing proposal preview and conflict re-check still
  guard the change.
- Keep the current "no silent overwrite" rule: nothing moves until the
  user confirms in the modal; success/failure feedback via the existing toast.

## Acceptance criteria

- Clicking a suggestion opens Reschedule with the slot, not a blank form.
- Confirming applies exactly one schedule mutation and records history
  through the existing scheduling path.
