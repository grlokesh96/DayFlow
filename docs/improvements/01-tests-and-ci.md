# 01 — Tests & CI

## Current state

- No test files anywhere in the repo; `package.json` scripts are only
  `dev`, `build`, `start`, `lint`.
- All verification in Phases 9–14 was targeted manual checks
  (typecheck, lint, build, ad-hoc logic scripts).

## Proposal

1. **Unit tests (Vitest)** for the pure libraries — they are deterministic
   and framework-free:
   - `src/lib/task-utils.ts` — `computeDayStats`, `tasksForDate`, date-key math
   - `src/lib/scheduling/*` — conflicts, proposals, availability
   - `src/lib/habits/schedule.ts` — streaks, skipped-day rules, schedules
   - `src/lib/goals/progress.ts` — progress modes and fallbacks
   - `src/lib/focus/timer.ts` — `remainingFor`, `nextPhaseAfter`, formatting
2. **E2E smoke (Playwright)**, a handful of flows only:
   - create/complete a task on Today
   - reschedule a task from the calendar (details → reschedule modal)
   - start/pause/resume a focus session and see history recorded
   - toggle a habit complete and see the streak update
3. **CI (GitHub Actions):** lint → typecheck → unit tests → build → E2E smoke
   on every PR. Add status badges to the README.

## Acceptance criteria

- `npm test` runs the unit suite; CI is green on a clean checkout.
- A deliberately broken streak/progress calculation fails CI.
