# DayFlow

Plan your day. Organize your life. Find your flow.

DayFlow is a premium, offline-first personal planning dashboard. It runs
entirely in the browser: no account, no backend, no cloud database. Phase 1
establishes the foundation — architecture, design system, theme management,
app layout and the Today dashboard shell. Feature modules (calendar, tasks,
goals, health, money, family, books, journal, analytics) arrive in later
phases and are shown as honest placeholders for now.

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
- `src/config`, `src/types`, `src/hooks`, `src/lib` — navigation config,
  shared types, hooks and utilities (storage, dates, class names)

## Design system

Warm paper surfaces in light mode, deep charcoal in dark mode, muted pastel
accents (sage, dusty sky, butter, lilac, clay, rose) as CSS tokens in
`src/app/globals.css`. Fraunces is the display serif; DM Sans carries the UI
text. The theme preference persists on-device and is applied before first
paint to avoid flashing.
