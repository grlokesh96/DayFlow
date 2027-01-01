<div align="center">

<img src="src/app/icon.svg" alt="DayFlow logo" width="96" />

# 🌊 DayFlow

### Plan your day. Organize your life. Find your flow.

A premium, **offline-first** personal planning dashboard that runs entirely in your browser —
no account, no backend, no cloud. Your data never leaves your device.

![Next.js](https://img.shields.io/badge/Next.js-16-black?style=for-the-badge&logo=nextdotjs)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?style=for-the-badge&logo=typescript)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss)
![PWA](https://img.shields.io/badge/PWA-installable-55684c?style=for-the-badge)
![Lighthouse PWA](https://img.shields.io/badge/Lighthouse_PWA-1.0-success?style=for-the-badge)
[![License](https://img.shields.io/badge/License-Apache--2.0-blue?style=for-the-badge)](LICENSE)

[🚀 Quick start](#-quick-start) · [✨ Features](#-features) · [🖼️ Screenshots](#️-screenshots) · [📚 Deep dives](#-deep-dives)

![DayFlow dashboard](docs/screenshots/dashboard.png)

</div>

---

## 🚀 Quick start

Requires **Node.js 20+**.

```bash
npm install
npm run dev
```

Open http://localhost:3000 — that's all you need. No environment variables, no database, no sign-up.

> 💡 **Tip:** in a production build (`npm run build && npm start`), DayFlow is an installable PWA
> with an offline app shell — add it to your home screen or desktop from your browser.

<details>
<summary><b>📜 Available scripts</b> (click to expand)</summary>

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Production build |
| `npm start` | Run the production build |
| `npm run lint` | Lint with ESLint |
| `npm run test:e2e` | Browser & accessibility audits (Playwright) |

</details>

---

## ✨ Features

| | Area | Highlights |
| --- | --- | --- |
| ☀️ | **Today dashboard** | Daily timeline, priorities, upcoming activity, progress rings — your whole day at a glance |
| 🗓️ | **Plan My Day** | Deterministic scheduler: fixed commitments stay put, flexible work fills the gaps around breaks & buffers |
| 🔀 | **Adaptive scheduling** | Drag-and-drop rescheduling with snapping and validity previews, “I'm running late” re-planning, carryover, and a restorable local History |
| ✅ | **Tasks** | Natural-language quick add, priorities, deadlines, categories, goal links |
| ⏰ | **Reminders & Focus** | Multi-time reminders with optional browser notifications & sounds, quiet hours, and a Pomodoro timer that stays accurate across tabs and refreshes |
| 📅 | **Calendar** | Day / week / month views, recurring events, monthly planning, local `.ics` import & export |
| 🎯 | **Goals & Habits** | Milestones, linked tasks, flexible habit schedules, streaks, and a monthly heatmap |
| 💚 | **Life modules** | Health, Money, Family, Books, Journal, and Analytics — all local, all private |
| 🎨 | **Design system** | Warm paper surfaces, deep-charcoal dark mode applied before first paint, Fraunces + DM Sans, reduced-motion support |
| 📴 | **Offline PWA** | Installable app shell with offline fallback; previously visited pages keep working with no connection |

```mermaid
flowchart LR
    A["☀️ Plan your day"] --> B["🗓️ Plan My Day<br/>scheduler"]
    B --> C["📅 Calendar<br/>fixed commitments"]
    A --> D["⏰ Reminders"]
    A --> E["⏱️ Focus timer"]
    E --> F["🎯 Goals & habits<br/>progress"]
    A -.->|"100% on-device<br/>localStorage"| G[("🔒 Your device only")]
```

---

## 🖼️ Screenshots

<details>
<summary><b>📅 Calendar, focus & goals</b> — click to expand the gallery</summary>

<br/>

| Calendar | Focus timer |
| :---: | :---: |
| ![Calendar month view](docs/screenshots/phase7-calendar-month.png) | ![Focus timer](docs/screenshots/phase6-focus-timer.png) |

| Goals | Habits |
| :---: | :---: |
| ![Goals overview](docs/screenshots/phase8-goals-overview.png) | ![Habit tracker](docs/screenshots/phase8-habits-tracker.png) |

More captures live in [`docs/screenshots/`](docs/screenshots/).

</details>

---

## 🛠️ Stack & structure

**Next.js 16 (App Router) · React 19 · TypeScript (strict) · Tailwind CSS v4 · Framer Motion · Lucide icons.**
All persistence goes through `src/lib/storage.ts` — localStorage with namespaced `dayflow:` keys, SSR-safe, and failure-tolerant.

<details>
<summary><b>🗂️ Repository map</b> — click to expand</summary>

- `src/app` — routes (Today at `/`, one route per section, Settings) + design tokens in `globals.css`
- `src/components/ui` — reusable primitives (button, card, dialog, menu…)
- `src/components/layout` — sidebar, header, mobile navigation, search
- `src/components/today` · `src/components/tasks` · `src/components/scheduling` — dashboard, tasks, Plan My Day & history
- `src/components/focus` · `src/components/reminders` — timer provider, focus page, reminder center
- `src/components/calendar` · `src/components/goals` · `src/components/habits` — calendar, goals, habits & analytics
- `src/components/health` · `money` · `family` · `books` · `journal` · `analytics` · `settings` — life modules
- `src/components/theme` — theme provider, pre-paint script, toggle
- `src/lib` — storage, scheduling engine, focus/reminder/calendar logic, PWA service worker registration
- `public/` — web app manifest, service worker, offline fallback, icons

</details>

---

## 📚 Deep dives

- [Scheduling engine](docs/phase4-scheduling.md) — allocation algorithm, conflicts, limitations
- [Adaptive scheduling](docs/phase5-adaptive-scheduling.md) — drag-and-drop model, delay, carryover, history
- [Reminders & focus](docs/phase6-reminders-focus.md) — notifications, sounds, timer data model
- [Calendar & monthly planning](docs/phase7-calendar-management.md) — recurrence, iCalendar import/export
- [Goals & habits](docs/phase8-goals-habits.md) — streak rules, milestones, analytics

---

<div align="center">

**DayFlow saves everything on this device. No account needed. 🔒**

[![License](https://img.shields.io/badge/License-Apache--2.0-blue?style=flat)](LICENSE)

</div>
