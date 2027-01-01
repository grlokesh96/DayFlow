# 03 — Data Safety: Backup & Restore

## Current state

- All user data lives in `localStorage` under ~40 keys
  (`src/lib/storage.ts` `STORAGE_KEYS`): tasks, events, goals, habits,
  focus sessions, health, money, journal, etc.
- Records are sanitized on read, which prevents crashes, but there is no
  way to export everything, recover from corruption, or move devices.
  (ICS export and analytics export exist for single domains only.)

## Proposal

1. **Full backup:** one button in Settings exports a single versioned JSON
   file containing every `dayflow:*` key plus schema/app version and
   export timestamp.
2. **Restore:** import validates the version and every payload through the
   existing per-domain sanitizers before writing; invalid entries are
   reported, not silently dropped. Restoring replaces current data only
   after an explicit confirmation (and offers a pre-restore backup download).
3. **Recovery UX:** if a store fails sanitization badly, show a non-destructive
   notice with "restore from backup" instead of an empty app.
4. **Storage health:** surface approximate local storage usage in Settings
   (quota errors currently fail silently in `local-store` writes).

## Acceptance criteria

- Export → wipe → import round-trips all domains on a fresh browser profile.
- A corrupt backup file is rejected with a readable error, data untouched.
- No schema changes to existing keys (backup is additive).
