# DayFlow Improvement Roadmap

Suggestions gathered after Phases 9–14 (design system, motion, 3D dashboard,
calendar, focus, goals/habits) were merged to `main`. Phases 9–14 made the
app feature-complete for its scope; these items focus on reliability,
verification, and maintainability rather than new features.

| # | Area | Why first | Effort |
| --- | --- | --- | --- |
| 1 | [Tests & CI](01-tests-and-ci.md) | Zero tests today; pure logic is highly testable | M |
| 2 | [Browser verification & accessibility](02-browser-verification-and-accessibility.md) | 3D orb and later phases never visually exercised | S–M |
| 3 | [Data safety: backup & restore](03-data-safety-backup-restore.md) | All data in ~40 `localStorage` keys, no recovery path | M |
| 4 | [PWA](04-pwa.md) | Offline-first app with no manifest/service worker | S |
| 5 | [Refactor large pages](05-refactor-large-pages.md) | 700–840-line page components; 69 raw native controls | M–L |
| 6 | [Actionable conflict suggestions](06-actionable-conflict-suggestions.md) | Suggested slots in the conflict panel are inert badges | S |
| 7 | [Performance: code-splitting](07-performance-code-splitting.md) | Heavy modals and the Three.js chunk on mid-range phones | S–M |
| 8 | [Housekeeping](08-housekeeping.md) | Token rotation, i18n readiness, docs/CI badges | S |

Each document records the current state (with evidence), the proposal,
and acceptance criteria. Implement one at a time as focused phases.
