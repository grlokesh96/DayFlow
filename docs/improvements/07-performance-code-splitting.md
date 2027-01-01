# 07 — Performance: Code-Splitting & Bundle Budget

## Current state

- All routes are statically prerendered; heavy modals
  (Plan My Day ~650 lines, event form, goal form) ship in their page chunks.
- The Three.js chunk is ~755KB minified — lazy-loaded (verified absent
  from initial HTML), but still a consideration on mid-range phones.

## Proposal

1. `next/dynamic` the infrequently opened heavy modals/dialogs
   (Plan My Day, schedule previews, calendar import/export, goal form)
   with the existing loading states as placeholders.
2. Add a bundle budget check in CI (e.g. fail if the initial route JS
   grows beyond an agreed threshold) using the build output or
   `@next/bundle-analyzer` occasionally — not necessarily on every build.
3. Re-check the 3D chunk on a throttled network/CPU profile; tighten the
   capability gates in `progress-orb.tsx` if it hurts low-end devices.

## Acceptance criteria

- Initial JS per route measurably smaller; modals appear with no layout shift.
- No functional change to any flow; budget enforced in CI.
