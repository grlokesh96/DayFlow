# DayFlow

Plan your day. Organize your life. Find your flow.

DayFlow is a premium, offline-first personal planning dashboard. It runs
entirely in the browser: no account, no backend, no cloud database. Phase 1
establishes the foundation — architecture, design system, theme management,
app layout and the Today dashboard shell. Phase 2 adds the daily dashboard and
timeline, Phase 3 adds task management and natural-language input, and Phase 4
adds deterministic intelligent scheduling, Phase 5 adds adaptive
scheduling through drag-and-drop, running-late adjustments and carryover, and
Phase 6 adds smart reminders, browser/sound alerts and a Pomodoro focus timer,
Phase 7 adds calendar management, local iCalendar import/export and monthly
planning, and Phase 8 adds goals management, milestones, habit tracking and
personal progress analytics. Feature modules (calendar, goals, health, money, family, books, journal,
analytics) arrive in later phases and are shown as honest placeholders for now.

## Plan My Day (Phase 4)

The Today dashboard can organize fixed commitments and flexible tasks into a
realistic daily proposal. Fixed activities keep their exact times; flexible
work is ranked by priority, deadline and duration, then placed into available
gaps with breaks and buffers. The engine runs entirely in the browser with no
AI or network dependency.

Click **Plan my day**, optionally enter activities one per line (for example,
"Gym at 5 PM for 1 hour"), generate a proposal, and review it before applying.
Unscheduled work is preserved with a clear reason and suggestion. Preferences
for working hours, lunch, breaks, focus periods, deadlines and workload limits
live in **Settings → Intelligent scheduling**.

See [docs/phase4-scheduling.md](docs/phase4-scheduling.md) for the engine
architecture, allocation algorithm, examples, conflict behavior, and known
limitations.

## Adaptive scheduling (Phase 5)

Drag activities by their handles to reschedule with 15- or 30-minute snapping,
valid/invalid destination previews, flexible-work reflow, and accessible
keyboard/dialog alternatives. **I'm running late** proposes a delay-aware
schedule around fixed commitments. Incomplete work can be carried to another
day without losing metadata or creating duplicates. Every significant change
is recorded locally in **History**, where a previous schedule can be restored.

See [docs/phase5-adaptive-scheduling.md](docs/phase5-adaptive-scheduling.md)
for the data model, scheduling logic, screenshots and manual verification.

## Reminders & focus (Phase 6)

Tasks can have multiple reminders with preset or custom times. DayFlow shows
in-app reminder cards and can optionally use browser notifications and
locally generated sounds, with quiet hours and overdue/reschedule policies in
Settings. A dedicated Focus page and dashboard widget provide Pomodoro and
custom focus/break sessions, task-linked timers, distraction-free mode, and
local focus history with SVG statistics. The timer uses a persisted target
timestamp so it remains accurate across background tabs and refreshes.

See [docs/phase6-reminders-focus.md](docs/phase6-reminders-focus.md) for the
architecture, data model, limitations and manual verification.

## Calendar & monthly planning (Phase 7)

The Calendar page offers day, week and month views for tasks and calendar
events. Events have their own model, categories, colors, all-day/multi-day
support and rule-based recurrence with single-occurrence editing. Fixed
appointments are respected by the scheduling engine. Local `.ics` import and
export support standard iCalendar files, and monthly planning adds goals and
reviews shared with the Goals page.

See [docs/phase7-calendar-management.md](docs/phase7-calendar-management.md)
for the architecture, recurrence/import details, limitations and manual
verification.

## Goals & habits (Phase 8)

The Goals page manages long-term and short-term goals with milestones, manual
or milestone/task-driven progress, and links to existing tasks. Habits support
boolean, numeric, duration and count tracking with daily, weekday,
weekly-target, month-day and monthly-target schedules. Streaks respect each
habit's frequency and skip rules, and a monthly heatmap makes history editable.
Habit activities can be placed into free planner slots, and goal/habit
reminders use the existing notification system. Monthly objectives from the
Calendar can be promoted into full goals with one click.

See [docs/phase8-goals-habits.md](docs/phase8-goals-habits.md) for the data
model, streak rules, integration details, limitations and manual verification.

## Run locally

Requires Node.js 20+.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Scripts

- `npm run dev` — start the development server
- `npm run build` — production build
- `npm start` — run the production build
- `npm run lint` — lint with ESLint

## Stack

Next.js (App Router), TypeScript (strict), Tailwind CSS v4, Framer Motion,
Lucide icons. All persistence goes through `src/lib/storage.ts`
(localStorage, namespaced `dayflow:` keys, SSR-safe).

## Structure

- `src/app` — routes (Today at `/`, one route per section, Settings)
- `src/components/ui` — reusable primitives (button, card, dialog, menu…)
- `src/components/layout` — sidebar, header, mobile navigation, search
- `src/components/theme` — provider, pre-paint script, toggle
- `src/components/today` — Today dashboard shell
- `src/components/settings` — profile, appearance and reset controls
- `src/components/scheduling` — Plan My Day, delay, carryover, reschedule and history
- `src/components/focus` — shared timer provider, focus page, settings and history
- `src/components/reminders` — reminder center, dashboard panel and task reminder fields
- `src/lib/focus`, `src/lib/reminders` — timer math, sessions, stats, reminder scheduling and delivery
- `src/components/calendar`, `src/lib/calendar` — calendar views, events, recurrence, ICS and monthly planning
- `src/components/goals`, `src/components/habits`, `src/lib/goals`, `src/lib/habits` — goals, milestones, habits, streaks and analytics
- `src/lib/scheduling` — deterministic allocation, movement, delay, carryover and history
- `src/config`, `src/types`, `src/hooks`, `src/lib` — navigation config,
  shared types, hooks and utilities (storage, dates, class names)

## Design system

Warm paper surfaces in light mode, deep charcoal in dark mode, muted pastel
accents (sage, dusty sky, butter, lilac, clay, rose) as CSS tokens in
`src/app/globals.css`. Fraunces is the display serif; DM Sans carries the UI
text. The theme preference persists on-device and is applied before first
paint to avoid flashing.
