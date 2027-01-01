# 08 — Housekeeping: Security, i18n, Docs

## Current state

- A GitHub personal access token was shared in plaintext during early
  phase work and remained valid through later phases.
- UI strings are hardcoded English (dates/times already use `Intl`).
- README exists, but there is no contributing/CI badge section and the
  per-phase design docs live loosely under `docs/`.

## Proposal

1. **Rotate/revoke the shared token** and prefer short-lived or
   environment-scoped credentials for agent sessions going forward.
2. **i18n (only if targeting non-English users):** extract strings behind
   a small message catalog; keep date/number formatting via `Intl` as today.
3. **Docs polish:** CI status badges in the README, a short architecture
   note (stores, scheduling engine, design tokens, motion system), and
   links from the README to `docs/` phase notes and this roadmap.

## Acceptance criteria

- Old token revoked; new credential scoped and documented for contributors.
- README badges/links render; architecture note matches the codebase.
