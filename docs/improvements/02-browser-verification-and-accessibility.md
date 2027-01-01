# 02 — Browser Verification & Accessibility

## Current state

- Phases 11–14 were implemented and verified by build/inspection only —
  no browser was available in the working environment.
- Unverified visually: the Three.js progress orb (Phase 11), calendar
  drag/reschedule flows (Phase 12), distraction-free focus overlay
  (Phase 13), and goals/habits visualizations (Phase 14).

## Proposal

1. Manual pass in a real browser (desktop + low-end Android):
   - Orb appears, arc follows completion %, parallax responds, and the
     `PaperSunrise` fallback appears with WebGL disabled / reduced-motion on.
   - Calendar: month/week/day navigation, reschedule preview, conflict panel.
   - Focus: start/pause/resume/skip/end, Escape exits distraction-free,
     countdown accurate after tab switch and refresh.
   - Habits: complete/undo, recent-days strip, history heatmap editing.
2. Automated **axe** accessibility checks (via Playwright) on the main
   routes: Today, Calendar, Focus, Goals, Settings.
3. Check keyboard-only paths end to end (skip link → nav → dialogs →
   Escape), visible focus rings, and 200% zoom / narrow-viewport layouts.

## Acceptance criteria

- No axe serious/critical violations on main routes.
- WebGL-disabled and reduced-motion fallbacks confirmed working.
- A short "verified on <browser/device>" note added to each phase PR.
