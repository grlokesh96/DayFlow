# 04 — PWA (Installable, Offline Shell)

## Current state

- The app is offline-first by design (all data local, static prerender),
  but ships no web app manifest and no service worker — it cannot be
  installed and does not cache its shell as an app.

## Proposal

1. Add `manifest.webmanifest` (name, icons, theme colors matching the
   Phase 9 tokens, `display: standalone`).
2. Add a minimal service worker: cache the app shell and static assets
   (stale-while-revalidate), with an offline fallback page. Keep it
   conservative — data is in `localStorage`, so no API caching needed.
3. Register the worker from the root layout; add an install prompt only
   where the platform fires `beforeinstallprompt` (no custom nagging UI).
4. Keep update behavior explicit: new worker waits until all tabs close
   or the user reloads (avoid mid-session surprise updates while a focus
   timer is running).

## Acceptance criteria

- Lighthouse PWA checks pass (installable, offline on reload).
- Existing routes/flows unchanged; timer behavior unaffected by SW lifecycle.
