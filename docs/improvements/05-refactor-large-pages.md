# 05 — Refactor Large Pages & Standardize Controls

## Current state

- Largest components: `goals/goals-page.tsx` (837 lines),
  `calendar/calendar-page.tsx` (~800), `today/today-dashboard.tsx` (721),
  `scheduling/plan-my-day-modal.tsx` (650), `today/daily-timeline.tsx` (646),
  `calendar/calendar-event-form.tsx` (595).
- ~69 raw native `<button>`/`<input>`/`<select>`/`<textarea>` usages in
  feature components bypass the Phase 9 UI primitives, so focus rings,
  heights, and disabled states vary by page.

## Proposal

1. Split page components by extracting hooks (`useCalendarUi`,
   `useTodayActions`, `useGoalsFilters`) and section components; keep
   behavior identical (no logic changes during the refactor).
2. Migrate raw controls to `Button`/`Input`/`Select`/`Field` (and add a
   shared `Textarea` primitive if needed) page by page, starting with the
   few forms that still hand-roll classes.
3. Prefer the existing `cn` + token classes over new one-off styles.

## Acceptance criteria

- No page component over ~400 lines; each extraction is behavior-neutral
  (same tests/manual checks pass before and after).
- No raw form controls remain outside the UI primitives layer.
