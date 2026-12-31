# Phase 8 — Goals Management, Habit Tracking & Personal Progress

Phase 8 adds a complete offline Goals and Habits system. It extends the existing
Phase 7 monthly objectives rather than replacing them: monthly goals can be
promoted into full Goal records, and both surfaces stay linked through a
shared `goalId`.

## Goals module

The `/goals` route now has five sections:

- **Overview** — active goals, today's habits, upcoming milestones and recent
  wins.
- **Goals** — searchable/filterable grid or list of all goals, with status and
  category filters and a custom-category editor.
- **Habits** — daily tracker plus the full habit manager.
- **Analytics** — goal and habit analytics with lightweight SVG charts.
- **Monthly plan** — the Phase 7 monthly planning/review panel, now sharing
  goals with the main Goals module.

### Goal model

`Goal` (`src/types/goals.ts`) supports title, description, category, type
(daily/weekly/monthly/quarterly/yearly/long-term), priority, start date,
target date, progress, status (not-started/in-progress/paused/completed/
cancelled), notes, color, milestones, reminders and completion timestamp.

Default categories: Career, Education, Health, Fitness, Finance, Personal
Development, Family, Travel, Lifestyle, Other. Custom categories are stored in
`dayflow:goal-categories`.

### Milestones

Milestones have a title, description, target date, status, completion date,
progress, order and reminder list. Users can create, edit, delete and reorder
them. A goal's progress mode is one of:

- **Manual** — the user's slider value.
- **Milestones** — completed milestones / total milestones.
- **Linked tasks** — completed linked tasks / total linked tasks.

`computeGoalProgress()` is the single calculation used by cards, details,
analytics and the dashboard. Milestone/task modes fall back to the manual
value when there is no source data, so percentages never double-count or drop
to an unexplained 0%.

### Task linking

`DayTask` gains an optional `goalId`. The task form and the goal form both
manage the same link. Linked tasks remain ordinary scheduled tasks; the goal
details view shows their completion counts and lets users toggle completion.
Deleting a goal unlinks its tasks without deleting them.

## Habit system

`Habit` supports boolean, numeric, duration and count tracking, a target value
and unit, preferred time, start/end dates, reminders, an optional linked goal,
and an optional preferred planner block.

Frequency options:

- every day;
- selected weekdays;
- times per week;
- specific days of month;
- times per month.

`HabitEntry` stores one deterministic record per habit/date:
`habit-entry:<habitId>:<date>`. Upserts therefore cannot create duplicate
completion records, and historical edits replace the same record.

### Daily tracker

The tracker shows habits scheduled for the selected date and supports:

- complete / undo;
- partial numeric, duration or count progress;
- skip / clear skip;
- a short note;
- adding the habit to the planner via a free slot (duplicate-safe);
- historical date navigation.

A partially completed habit is never treated as fully complete: numeric,
duration and count entries must reach the configured target.

### Streaks

`src/lib/habits/schedule.ts` computes streaks from the configured frequency:

- weekday/daily/month-day habits use day-based streaks;
- weekly-target and monthly-target habits use week/month buckets;
- unscheduled days are ignored, not failures;
- skipped days follow the user-configured rule: preserve, break, or count as
  done;
- today's incomplete scheduled habit does not break a streak until the day is
  over;
- editing a historical entry recalculates current and longest streaks
  immediately;
- the same completion cannot be counted twice because entries are keyed by
  date and deterministic id.

The history view shows current/longest streaks, total completed days,
overall/weekly/monthly consistency, and a monthly heatmap with Completed,
Partial, Missed, Skipped and Not scheduled states. Users can select any
historical date and update its entry.

## Habit scheduling integration

`src/lib/habits/planner.ts` suggests a free slot using the existing scheduling
availability calculator (which already excludes tasks and calendar events).
"Add to planner" creates a normal `DayTask` linked with `habitId`, so it appears
in the timeline, can be rescheduled, and is never duplicated on the same date.
The original habit frequency is untouched. A missed habit does not create
unlimited overdue tasks — a planner activity is only created on demand.

## Goal and habit reminders

The Phase 6 reminder engine now also evaluates goal deadlines, milestone
target dates and scheduled habits. Reminders reuse notification preferences,
quiet hours, the delivery log and the in-app/browser/sound pipeline. Completed
or paused goals and completed/skipped habit entries are excluded. Reminder
clicks deep-link into `/goals?goal=...` or `/goals?tab=habits&habit=...`.

## Dashboard and search

A **Goals & habits** dashboard panel shows active goal progress, today's habit
checklist, current best streak, upcoming milestones and recent completions.
Global Ctrl+K search now includes pages, goals, milestones and habits.

## Monthly planning integration

Phase 7 monthly objectives remain in `dayflow:monthly-goals`. A **Track as
goal** action creates a full Goal and writes its id back to the monthly
objective (`goalId`). The monthly view then shows **Tracked in Goals**, keeping
one objective and one goal record linked rather than duplicating them.

## Data architecture

New storage keys:

```
dayflow:goals
dayflow:goal-categories
dayflow:habits
dayflow:habit-entries
dayflow:goals-habits-preferences
```

New reusable modules:

- `src/lib/goals/{sanitize,store,progress,analytics,index}.ts`
- `src/lib/habits/{sanitize,store,schedule,analytics,planner,index}.ts`
- `src/lib/reminders/goals-habits.ts`
- `src/lib/local-store.ts` — a small collection-store factory matching the
  existing task/calendar store semantics.

Business logic stays out of React components. The task model gains optional
`goalId` and `habitId` fields, and `MonthlyGoal` gains optional `goalId`; all
are backwards-compatible and sanitized.

## Manual verification

1. Create a goal with a title, category, type, priority, dates and two
   milestones. Confirm it appears in the Goals grid/list.
2. Switch progress mode to Milestones, complete one milestone, and verify
   the card and details both show the same percentage.
3. Link existing tasks to the goal. Switch to Linked Tasks mode and verify
   completion updates the percentage. Unlink a task and verify it stays in
   the task list.
4. Pause, resume, complete, reopen and delete a goal. Verify linked tasks are
   not deleted.
5. Open the Goals page after creating a monthly objective in Monthly plan;
   click Track as goal and verify the objective shows "Tracked in Goals".
6. Create a boolean habit and a duration/count habit with weekday frequency.
   Verify only scheduled weekdays appear in the tracker.
7. Mark a boolean habit complete and undo it. Log partial progress on a
   duration habit and verify it is not marked complete. Reach the target and
   verify it becomes complete.
8. Skip a day and test the three skip rules in the Habits section. Verify
   unscheduled days do not affect streaks.
9. Open habit history, select a past date, edit it, and verify the heatmap,
   streaks and analytics update.
10. Add a habit to the planner and verify one task is created at a free time;
    repeated clicks do not duplicate it. Reschedule it with existing tools.
11. Configure goal/habit reminders and verify they appear in the dashboard
    reminder panel and respect notification settings.
12. Check the dashboard Goals & habits panel and global search for goals,
    milestones and habits.
13. Review Analytics for category progress, monthly trend, habit consistency,
    best habits and needs-attention lists.
14. Check light/dark themes and mobile layouts.

## Validation commands

```bash
npx tsc --noEmit
npm run lint
npm run build
```

A temporary local logic check was used during development for streak,
progress and heatmap behavior. No test framework or test suite was added.

## Known limitations

- Goal and habit data live on the current device; there is no cross-device
  synchronization.
- Weekly-target/monthly-target streaks use week/month buckets rather than
  individual scheduled weekdays.
- Habit analytics focus on recent consistency and history; there is no
  external analytics service.
- A scheduled habit activity is created on demand, not automatically every
  day, to avoid generating unlimited overdue tasks.
- Monthly goals are linked into the full Goals module only when the user
  chooses "Track as goal"; existing monthly objectives remain editable in
  Monthly plan.

## Screenshots

- `docs/screenshots/phase8-goals-overview.png`
- `docs/screenshots/phase8-habits-tracker.png`
- `docs/screenshots/phase8-goal-details.png`
- `docs/screenshots/phase8-habit-history.png`
