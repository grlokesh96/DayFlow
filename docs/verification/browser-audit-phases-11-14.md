# Browser Verification & Accessibility Audit — Phases 11–14

Real-browser verification of the Phase 11 (3D orb), 12 (calendar), 13 (focus)
and 14 (goals/habits) work, which had previously been verified by build and
inspection only. Executable tests live in `tests/audit.spec.ts`
(run with `npm run test:e2e`); this document is the evidence record.

## Environment

| Item | Value |
| --- | --- |
| Browser | Chromium 159.0.8154.58 (Alpine system build, headless) |
| OS / device | Linux container (Alpine), no physical Android device |
| Viewports | Desktop 1280×800; mobile emulation 375×667 (touch); overflow checks at 375 / 640 / 768px |
| Runner | Playwright 1.66.1 `@playwright/test`, axe-core 4.14.1 |
| WebGL in env | **Unavailable** — this Chromium build exposes no `webgl`/`webgl2` context (also under Xvfb/SwiftShader flags). See limitations. |

Final result: **21 passed, 15 skipped** (desktop-only scenarios on the mobile
project), **0 failed**.

## Phase results

### Phase 11 — 3D progress orb

- With WebGL unavailable, the `PaperSunrise` 2D fallback renders, no
  `<canvas>` is created, and the sr-only progress text is present — verified
  at desktop size, with `--disable-webgl`, and under
  `prefers-reduced-motion` emulation (three separate contexts).
- Canvas rendering, arc accuracy and parallax **could not be exercised**:
  this Chromium build returns no WebGL context under any flag combination
  tried (headless, SwiftShader, headed under Xvfb). No console/page errors
  occurred in any case. Re-run the orb test on a WebGL-capable browser to
  close this gap; the test branches to full canvas assertions automatically
  when WebGL exists.
- Below `md` the hero slot (and orb) is hidden by design — confirmed in the
  375px layout checks.

### Phase 12 — Calendar

- Month/week/day switching, selected-date behavior, and the selected-day
  panel render correctly; seeded overlapping task+events produced the
  conflict panel ("Task overlaps a calendar event", "Calendar events
  overlap") with alternatives — see `screenshots/calendar-conflicts.png`.
- Reschedule flow verified end-to-end by keyboard: task → details →
  Reschedule → pick next working day → **Review reschedule** preview →
  Apply → toast → after reload the task is on the new date.
  Attempting a Saturday move correctly showed `canApply=false`
  ("Not a working day", Apply disabled) — scheduling rules intact. The
  cancel path (Restore previous schedule) leaves the task untouched.
- Note: calendar views intentionally have no pointer drag-and-drop (by
  design in Phase 12); drag lives in Today's timeline. The modal flow above
  is the keyboard/touch-accessible equivalent and was verified instead.

### Phase 13 — Focus mode

- Start (15 min) → countdown ticks down (`role="timer"`), document title
  mirrors `MM:SS · Focus — DayFlow`; Pause freezes the displayed time over
  a 1.2s wait; Resume continues; **refresh preserves the running session**;
  distraction-free overlay opens and **Escape closes it**; Skip advances to
  a break; End session returns to ready. See `screenshots/focus-overlay.png`.
- Background-tab throttling itself cannot be faithfully simulated headless;
  accuracy rests on the verified timestamp design (`targetAt − Date.now()`,
  unit-checked in Phase 13) plus the refresh check here.

### Phase 14 — Goals & habits

- Goal card ring renders `aria-valuenow=25` for a 1-of-4-milestones goal
  seeded through real stores; milestone segments present.
- Habit: Mark complete → Done badge; **persists after reload**; Undo clears
  it; history modal heatmap shows the seeded completed day (previous-month
  navigation) — see `screenshots/habit-heatmap.png`.
- Seeding note: the harness initially re-seeded `localStorage` on reload,
  which masked persistence — fixed with a session-guarded seed; app
  behavior was correct throughout.

## Accessibility audit (axe, WCAG 2.2 AA tags)

All five routes (Today, Calendar, Focus, Goals, Settings) were audited.

**Before fixes:** 2 serious rules per route —
`aria-prohibited-attr` (ReminderCenter `aria-label` on a plain `div`) and
`color-contrast` (light-mode `--sky` 4.36:1, `--lilac` 4.33:1, `--clay`
3.91:1, `--rose` 4.25:1 badge/nav text).

**Fixes applied (no suppressions):**

- ReminderCenter: removed the prohibited `aria-label` (live region kept;
  reminder cards already carry `role="status"`).
- Light tokens deepened in `globals.css`: sky `#4f6d86 → #456178` (5.2:1),
  lilac `#6f5f9d → #65548f` (5.1:1), clay `#a85a40 → #96452c` (5.2:1),
  rose `#9c5468 → #8d4a5c` (5.1:1). Dark-mode pairs already ≥5.9:1.
- `Modal`: focus now returns to the opening trigger on close (verified
  keyboard-only) — previously focus was lost to `<body>`.
- Today priorities grid: explicit `grid-cols-1` — the implicit track
  overflowed 375px viewports by 4px.

**After fixes:** zero violations at **any** impact level on all five routes.

## Keyboard & responsive

- Skip link receives focus on first Tab and jumps to `#main-content`;
  sidebar links activate by keyboard; dialog Escape closes and focus
  returns to the trigger; Tab continues from there (no traps).
- No horizontal overflow at 375 / 640 / 768px on any audited route
  (640px ≈ 200% zoom layout width at 1280px design width — an approximation
  of browser zoom, not a literal zoom emulation).
- Mobile project (375px, touch) ran the responsive suite; desktop-only
  interaction scenarios were skipped there by design.

## Limitations

- **WebGL canvas path unexercised** (environment Chromium has no WebGL);
  fallback verified in three contexts instead. Re-run on a WebGL-capable
  browser for arc/parallax verification.
- **No physical Android device** — mobile results are Chromium emulation
  at 375px, not hardware.
- True background-tab timer throttling and literal 200% browser zoom are
  approximated as described above.
- Screenshots were captured for the conflict panel, focus overlay and
  habit heatmap (in `screenshots/`); the orb screenshot requires WebGL.
