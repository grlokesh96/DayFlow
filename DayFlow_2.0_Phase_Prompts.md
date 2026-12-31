# DayFlow 2.0 — Phase-by-Phase Implementation Prompt Guide

**Repository:** https://github.com/grlokesh96/DayFlow  
**Target:** Upgrade DayFlow into a premium, interactive productivity application with selective 3D experiences and carefully justified Rust/WebAssembly functionality.

This guide contains independently executable prompts for Phases 9–17. Run only one phase at a time. Each phase instructs your coding agent to inspect the repository, implement only the requested scope, perform narrowly targeted verification, commit its changes, push a branch, and open a Pull Request.

---

## How to use this guide

1. Open the DayFlow repository in your coding agent (OpenCode, Qwen, or another repository-aware coding agent).
2. Start with Phase 9. Copy the complete prompt for that phase.
3. Review the agent's plan before allowing implementation if your tool supports plan/approval mode.
4. Review the resulting diff and PR before starting the next phase.
5. Do not start a later phase until the previous phase is merged or you have deliberately decided to continue from its branch.

### Phase tracker

- [ ] Phase 9 — Design system and visual foundation
- [ ] Phase 10 — Motion and interaction foundation
- [ ] Phase 11 — Interactive 3D dashboard
- [ ] Phase 12 — Interactive calendar and timeline
- [ ] Phase 13 — Immersive focus experience
- [ ] Phase 14 — Goals and habits visualization
- [ ] Phase 15 — Rust/WebAssembly performance module
- [ ] Phase 16 — Performance, accessibility and responsive optimization
- [ ] Phase 17 — Final integration and product polish

---

# Global instructions — apply to every phase

The following rules are included in every prompt. Do not remove them when copying an individual phase.

- Work inside the existing `DayFlow` repository. Do not create a replacement application.
- First inspect the current repository structure, `package.json`, lockfile, framework configuration, existing components, styling conventions, data models, storage layer and relevant documentation. Treat the actual repository as the source of truth; do not assume that the architecture described in this guide exactly matches the current code.
- Preserve all existing working features, business rules, routes, data, persistence behavior and offline-first capabilities unless the phase explicitly requires a change.
- Reuse existing dependencies and components where practical. Do not add a library merely because it is mentioned in this guide. Check compatibility and bundle impact before adding anything.
- Do not perform broad refactoring, rename unrelated files, change unrelated features, or rewrite working business logic.
- Do not add backend services, authentication systems, databases, Docker, Kubernetes, CI/CD pipelines, cloud infrastructure or other DevOps implementation. This project scope is application development only.
- Do not introduce Rust until Phase 15. Do not rewrite the frontend in Rust.
- Keep 3D features purposeful, optional where appropriate, lazy-loaded and equipped with a graceful 2D fallback. Do not turn ordinary text, forms or task lists into heavy 3D scenes.
- Respect reduced-motion preferences, keyboard navigation, semantic HTML and accessible contrast.
- Avoid large assets, unnecessary animation loops, memory leaks, unbounded event listeners and avoidable client-side JavaScript.
- Never invent existing APIs, files, components or scripts. Inspect first and adapt the implementation to the repository.
- Do not delete or overwrite user data. Preserve compatibility with existing stored data. If a migration is needed, make it backward-compatible and safe.
- Do not run the entire test suite, every test directory, unrelated end-to-end tests, load tests, benchmarks, or unrelated lint/build jobs by default.
- Run only the smallest relevant checks for the files and behavior changed in this phase. Prefer a targeted test or type check when available. If no relevant test exists, use a focused manual verification or the narrowest useful check.
- Do not create new tests just to increase test count. Add or update a test only when it directly verifies a new or changed behavior and can be run narrowly.
- If a required check is unavailable, explain why. Do not run unrelated checks as a substitute.
- Never claim a test passed unless it was actually run and passed. Report skipped checks explicitly.
- Before editing, provide a short plan and identify the files likely to change. Then implement the phase.
- At the end, summarize changes, list files changed, report only checks actually run, and mention known limitations.
- Create a dedicated branch for the phase using a clear name such as `feat/phase-09-design-foundation`. Do not work directly on `main` or the repository's default branch.
- Do not amend, force-push, reset, or overwrite other people's commits. Do not merge the PR.
- Commit only files belonging to this phase, using a clear conventional commit message.
- Push the phase branch and open a Pull Request against the repository's default branch. If GitHub authentication or permissions are unavailable, leave the changes committed locally and provide the exact commands and blocker; do not claim that a PR was created.
- Do not include unrelated formatting churn or generated files in the commit.
- Stop after opening the PR. Do not start the next phase automatically.

## Standard completion report

At the end of every phase, provide:

1. **Implemented:** concise list of completed scope.
2. **Design/architecture decisions:** important choices and why.
3. **Files changed:** paths and purpose.
4. **Verification:** exact commands run and their results; list skipped checks and reasons.
5. **Compatibility:** how existing DayFlow features and stored data were preserved.
6. **Git:** branch name, commit hash, pushed status and PR URL (or exact blocker).
7. **Follow-up:** only genuine remaining work; do not invent extra tasks.

---

# Phase 9 — Premium design system and visual foundation

## Objective

Establish a consistent premium visual language for DayFlow 2.0 before introducing complex motion or 3D experiences. The interface should feel modern, calm, polished and productivity-focused—not visually noisy.

## Prompt — copy everything below

> You are working in the existing DayFlow repository: https://github.com/grlokesh96/DayFlow.
>
> Implement **Phase 9: Premium Design System and Visual Foundation**.
>
> ### First: inspect before changing
>
> Inspect the actual repository, existing pages, shared layout, component structure, Tailwind configuration, theme implementation, typography, icons, responsive breakpoints and existing UI conventions. Identify the current design system, if one exists. Do not assume file paths or replace the current architecture.
>
> Before implementation, provide a concise plan and list the files you expect to modify.
>
> ### Design direction
>
> Create a premium productivity-product aesthetic:
>
> - Clean, confident layout with strong visual hierarchy.
> - Refined typography and consistent spacing.
> - Subtle depth through borders, shadows, layered surfaces and restrained gradients.
> - Carefully designed light and dark themes.
> - Calm neutral base colors with a small, consistent accent palette.
> - Rounded surfaces used consistently, not excessively.
> - Clear hover, focus, active, selected, disabled and loading states.
> - Responsive layouts for desktop, tablet and mobile.
>
> Avoid excessive glassmorphism, oversized gradients, decorative clutter, low-contrast text and unnecessary visual effects.
>
> ### Implementation scope
>
> 1. Establish or refine design tokens for color, typography, spacing, radius, elevation, borders and transitions.
> 2. Reuse the existing theme mechanism. Preserve user theme preferences and existing theme behavior.
> 3. Improve shared application shell elements such as navigation, sidebar, top bar and page containers where necessary.
> 4. Standardize reusable buttons, cards, inputs, dialogs, menus, badges and empty states where these components already exist.
> 5. Improve dashboard visual hierarchy without changing its business logic.
> 6. Make interactive states visually clear and keyboard focus visible.
> 7. Ensure layouts do not overflow at common mobile widths.
> 8. Use existing icon dependencies where possible. Do not add an icon library unnecessarily.
>
> ### Scope boundaries
>
> - Do not add 3D scenes in this phase.
> - Do not add Rust or WebAssembly.
> - Do not change scheduling, reminders, task calculations, persistence schemas or other business logic.
> - Do not redesign every feature page if a shared design-system change can achieve consistency.
> - Do not add unrelated product features.
>
> ### Quality requirements
>
> - Preserve all existing routes and interactions.
> - Maintain accessible contrast and semantic controls.
> - Keep the initial page lightweight.
> - Avoid duplicating design tokens or creating competing styling systems.
> - Prefer incremental changes that fit the existing stack.
>
> ### Verification
>
> Run only targeted checks relevant to the changed components and styles. Do not run the full test suite or unrelated E2E tests. If a focused visual/manual check is more appropriate, perform it and report exactly what was checked. Do not add tests unless a directly affected behavior needs one.
>
> ### Git and PR
>
> Create branch `feat/phase-09-design-foundation`, commit only Phase 9 changes, push it and open a PR against the default branch. Do not merge it. If authentication prevents the PR, report the exact blocker and provide commands to finish.
>
> Finish using the Standard completion report defined in this guide. Stop after the PR is created.

---

# Phase 10 — Motion and interaction foundation

## Objective

Create a consistent, performant motion language for transitions and interactions across DayFlow. Build reusable patterns before adding feature-specific 3D experiences.

## Prompt — copy everything below

> You are working in the existing DayFlow repository: https://github.com/grlokesh96/DayFlow.
>
> Implement **Phase 10: Motion and Interaction Foundation**.
>
> ### First: inspect before changing
>
> Inspect the existing animation dependencies, components, routing transitions, dialogs, menus, drag-and-drop interactions and theme tokens. Check whether Motion/Framer Motion is already installed and which API version the repository uses. Reuse the current dependency where suitable; do not install a duplicate animation library.
>
> Provide a short implementation plan and identify the files likely to change before editing.
>
> ### Implementation scope
>
> 1. Define a small set of reusable motion tokens: duration, easing, distance and spring presets.
> 2. Create reusable animation patterns for:
>    - Page and section entrance.
>    - Card entrance and exit.
>    - Dialog and popover appearance.
>    - Expand/collapse.
>    - Button press and hover feedback.
>    - List item state changes.
>    - Toast and notification appearance.
> 3. Use layout animation only where it improves clarity.
> 4. Keep existing drag-and-drop behavior reliable. Do not let decorative animations interfere with pointer or keyboard interaction.
> 5. Ensure animations do not delay important actions or make the interface feel slow.
> 6. Respect `prefers-reduced-motion` and provide reduced or disabled motion when requested.
> 7. Avoid animating expensive layout properties continuously. Prefer transform and opacity where appropriate.
> 8. Clean up animation subscriptions, observers and event listeners when components unmount.
> 9. Ensure transitions remain usable on touch devices and lower-powered hardware.
>
> ### Motion design principles
>
> - Motion should communicate hierarchy, continuity, feedback or state—not merely decorate.
> - Use short, restrained interactions for routine actions.
> - Avoid constant floating, pulsing or parallax across the entire interface.
> - Do not animate every element on every render.
> - Keep the interface usable when animation is disabled.
>
> ### Scope boundaries
>
> - Do not add Three.js or React Three Fiber in this phase.
> - Do not add Rust or WebAssembly.
> - Do not rewrite existing page layouts or business logic.
> - Do not introduce global animation behavior that causes all pages to animate unnecessarily.
>
> ### Verification
>
> Verify only the shared motion utilities and a small number of representative components changed in this phase. Run only relevant targeted checks. Do not run all tests, unrelated E2E tests or a full benchmark suite. Report reduced-motion and keyboard behavior actually checked.
>
> ### Git and PR
>
> Create branch `feat/phase-10-motion-foundation`, commit only Phase 10 changes, push and open a PR against the default branch. Do not merge. If GitHub access is unavailable, report the blocker and exact next commands.
>
> Finish using the Standard completion report. Stop after the PR is created.

---

# Phase 11 — Interactive 3D dashboard

## Objective

Introduce a selective 3D experience on the main dashboard while preserving a fast, practical 2D productivity interface.

## Prompt — copy everything below

> You are working in the existing DayFlow repository: https://github.com/grlokesh96/DayFlow.
>
> Implement **Phase 11: Interactive 3D Dashboard**.
>
> ### First: inspect before changing
>
> Inspect the current dashboard, task and goal data sources, shared design system from earlier phases, client/server component boundaries, existing animation setup and dependency versions.
>
> Determine whether React Three Fiber, Three.js and Drei are already available. If not, assess whether adding them is justified. Add only the minimum compatible dependencies needed for this phase. Do not add multiple overlapping 3D libraries.
>
> Provide a plan and identify the dashboard components that will change.
>
> ### Experience to build
>
> Create a premium dashboard with a restrained 3D visual element that complements the existing productivity information.
>
> 1. Add one purposeful 3D hero element, such as a layered progress orb, floating productivity object or abstract daily-progress visualization.
> 2. Make the hero element respond to meaningful dashboard state, such as daily completion or focus progress, using existing data.
> 3. Add subtle pointer interaction or controlled parallax only if it remains comfortable and does not interfere with controls.
> 4. Keep task lists, labels, numbers, navigation and actions as normal accessible HTML components.
> 5. Add clear loading and fallback states.
> 6. Lazy-load the 3D module so it does not block the initial dashboard render.
> 7. Provide a 2D fallback when WebGL is unavailable, reduced motion is requested, or the user/device cannot support the scene.
> 8. Dispose of Three.js resources correctly and avoid unnecessary render loops.
> 9. Ensure the scene does not cover, intercept or obstruct normal dashboard controls.
>
> ### Visual direction
>
> Use refined lighting, restrained materials, soft depth and smooth but subtle movement. Avoid a game-like interface, excessive particles, large textures or a full-screen 3D environment.
>
> ### Data and behavior
>
> - Use the existing dashboard data and state.
> - Do not invent new progress calculations if the application already has authoritative calculations.
> - Do not duplicate task or goal state inside the 3D scene.
> - Treat the 3D element as a visualization, not a source of truth.
>
> ### Scope boundaries
>
> - Do not rebuild the entire dashboard.
> - Do not change task scheduling, completion or persistence logic.
> - Do not add Rust or WebAssembly.
> - Do not add 3D scenes to other pages in this phase.
>
> ### Verification
>
> Verify the dashboard with the 3D element enabled and its fallback path where practical. Run only targeted checks for changed modules. Do not run the full test suite, unrelated browser tests or broad performance suites. Report any environment limitations, including inability to verify WebGL behavior.
>
> ### Git and PR
>
> Create branch `feat/phase-11-3d-dashboard`, commit only Phase 11 changes, push and open a PR against the default branch. Do not merge. If GitHub authentication is unavailable, report the exact blocker.
>
> Finish using the Standard completion report. Stop after the PR is created.

---

# Phase 12 — Interactive calendar and timeline

## Objective

Improve the calendar into an intuitive visual planning workspace with smooth transitions and useful interactions.

## Prompt — copy everything below

> You are working in the existing DayFlow repository: https://github.com/grlokesh96/DayFlow.
>
> Implement **Phase 12: Interactive Calendar and Timeline**.
>
> ### First: inspect before changing
>
> Inspect the existing calendar implementation, date utilities, scheduling rules, drag-and-drop behavior, task model, event model, timezone handling and persistence. Identify the current source of truth for dates and scheduled items.
>
> Provide a short plan before implementation.
>
> ### Implementation scope
>
> 1. Improve day, week and month navigation with smooth, restrained transitions.
> 2. Create a readable daily timeline showing scheduled tasks and events.
> 3. Improve visual distinction between completed, upcoming, overdue and unscheduled items using existing statuses.
> 4. Preserve and improve drag-and-drop rescheduling, including clear drop targets and feedback.
> 5. Support keyboard-accessible alternatives for moving or rescheduling items.
> 6. Show scheduling conflicts clearly without silently changing user data.
> 7. Add a useful selected-day detail view or panel where it fits the existing design.
> 8. Keep date navigation and selected state predictable.
> 9. Ensure touch interactions work on mobile and do not depend solely on hover.
> 10. Reuse existing calendar and scheduling utilities instead of creating competing date logic.
>
> ### Interaction requirements
>
> - Moving an item must use the existing business rules and persistence path.
> - Confirm or clearly communicate consequential changes where the current product behavior requires it.
> - Avoid accidental rescheduling from decorative gestures.
> - Preserve timezone and date-boundary behavior.
> - Keep animation separate from the actual scheduling operation.
>
> ### Scope boundaries
>
> - Do not replace the scheduling engine.
> - Do not add Rust or WebAssembly.
> - Do not introduce a new calendar backend or external calendar integration.
> - Do not add 3D objects to the calendar. Use the existing motion foundation for subtle transitions only.
> - Do not alter unrelated task, goal or habit features.
>
> ### Verification
>
> Run only focused checks for date navigation, timeline rendering and the specific rescheduling behavior changed. Do not run the complete test suite or unrelated E2E tests. Do not create broad date test matrices unless a specific changed behavior requires a targeted regression check.
>
> ### Git and PR
>
> Create branch `feat/phase-12-interactive-calendar`, commit only Phase 12 changes, push and open a PR against the default branch. Do not merge. Report any authentication or permission blocker accurately.
>
> Finish using the Standard completion report. Stop after the PR is created.

---

# Phase 13 — Immersive focus experience

## Objective

Make focus sessions more engaging through an optional immersive interface, without compromising timer accuracy or existing session persistence.

## Prompt — copy everything below

> You are working in the existing DayFlow repository: https://github.com/grlokesh96/DayFlow.
>
> Implement **Phase 13: Immersive Focus Experience**.
>
> ### First: inspect before changing
>
> Inspect the existing Pomodoro/focus timer, timer state management, persistence behavior, notifications, session history, task association and current focus UI. Understand how the timer behaves across navigation, refresh and browser backgrounding.
>
> Provide a short plan before editing.
>
> ### Implementation scope
>
> 1. Create a refined focus-mode layout with a clear timer, current task, session status and essential controls.
> 2. Add an optional ambient visual background or lightweight 3D scene if it can be implemented without making the timer unreliable.
> 3. Use smooth transitions for starting, pausing, resuming, completing and leaving a session.
> 4. Make start, pause, resume, skip and stop actions unambiguous.
> 5. Keep the timer's existing source of truth and persistence logic. Do not make animation frame counts or component render cycles responsible for elapsed time.
> 6. Ensure the displayed time is derived from reliable timestamps or the existing timer implementation so background tab throttling does not cause timer drift.
> 7. Preserve existing session history and task associations.
> 8. Provide a distraction-free layout with essential controls still accessible.
> 9. Support reduced motion, keyboard use and mobile layouts.
> 10. Provide a low-resource visual mode and a non-3D fallback.
>
> ### Scope boundaries
>
> - Do not rewrite the timer engine unless inspection proves a specific defect must be corrected for this phase.
> - Do not add audio playback, notification permissions or new external services unless already supported and explicitly required by existing product behavior.
> - Do not add Rust or WebAssembly.
> - Do not change unrelated dashboard, calendar, goals or habit logic.
>
> ### Verification
>
> Verify only the focus UI and directly affected timer transitions. Do not run unrelated tests, full E2E suites or long-duration timer tests. If a manual timer check is used, state its duration and what was verified. Never claim long-term accuracy from a short check.
>
> ### Git and PR
>
> Create branch `feat/phase-13-focus-experience`, commit only Phase 13 changes, push and open a PR against the default branch. Do not merge. Report blockers honestly.
>
> Finish using the Standard completion report. Stop after the PR is created.

---

# Phase 14 — Goals and habits visualization

## Objective

Make goals and habits more motivating and understandable through interactive progress visualizations while preserving the existing tracking logic.

## Prompt — copy everything below

> You are working in the existing DayFlow repository: https://github.com/grlokesh96/DayFlow.
>
> Implement **Phase 14: Goals and Habits Visualization**.
>
> ### First: inspect before changing
>
> Inspect existing goal and habit models, progress calculations, streak logic, completion rules, persistence and related pages. Identify the authoritative source of every displayed metric.
>
> Provide a short implementation plan before editing.
>
> ### Implementation scope
>
> 1. Improve goal cards with clear progress, milestones, deadlines and status.
> 2. Add interactive progress rings, bars or compact visualizations using existing values.
> 3. Improve habit tracking with a readable calendar or streak visualization.
> 4. Add subtle completion feedback and milestone transitions.
> 5. Make progress details available in accessible text, not only through graphics.
> 6. Support hover, click, touch and keyboard interactions as appropriate.
> 7. Make empty, paused, completed and overdue states visually distinct.
> 8. Keep charts and visualizations responsive and lightweight.
> 9. Use 3D only if it adds meaningful value and can be lazy-loaded with a 2D fallback. Prefer 2D for frequently used tracking controls.
> 10. Preserve existing goal and habit data and calculations.
>
> ### Data correctness
>
> - Do not invent streaks or progress percentages.
> - Do not change how a habit day is counted.
> - Do not silently reinterpret missed days, timezones or goal deadlines.
> - Do not create a second progress calculation that can disagree with the existing model.
>
> ### Scope boundaries
>
> - Do not introduce new gamification systems, points, leaderboards or social features.
> - Do not add Rust or WebAssembly.
> - Do not change unrelated scheduling or focus behavior.
>
> ### Verification
>
> Run only focused checks for the progress and habit UI behavior changed. Do not run all tests, unrelated E2E suites or broad analytics tests. Report any manual verification performed.
>
> ### Git and PR
>
> Create branch `feat/phase-14-goals-habits-visuals`, commit only Phase 14 changes, push and open a PR against the default branch. Do not merge. If access is unavailable, provide the exact blocker and next steps.
>
> Finish using the Standard completion report. Stop after the PR is created.

---

# Phase 15 — Rust and WebAssembly performance module

## Objective

Introduce Rust selectively for a proven computation-heavy area. Keep the frontend in its existing language and avoid adding Rust where TypeScript is already sufficient.

## Prompt — copy everything below

> You are working in the existing DayFlow repository: https://github.com/grlokesh96/DayFlow.
>
> Implement **Phase 15: Selective Rust/WebAssembly Performance Module**.
>
> ### First: measure and inspect
>
> Inspect the current scheduling and optimization code, its inputs and outputs, data structures, existing TypeScript implementation, package manager, build tooling and browser support.
>
> Do not assume Rust is automatically faster. Identify one specific computation that is demonstrably suitable for WebAssembly. If no meaningful performance bottleneck exists, do not force a Rust migration; report the evidence and propose the smallest useful Rust proof of concept or recommend deferring this phase.
>
> Provide a plan, the candidate function and the reason for selecting it before implementation.
>
> ### Architecture
>
> - Keep Next.js, React and TypeScript as the application layer.
> - Use Rust only for the selected computation.
> - Compile the Rust module to WebAssembly using a compatible and maintained Rust/WASM toolchain.
> - Use a small, explicit TypeScript wrapper around the WASM interface.
> - Keep the existing TypeScript implementation as a fallback and correctness reference.
> - Load the WASM module lazily if it is not needed during initial page rendering.
> - Avoid blocking the main thread for expensive work; consider a Web Worker only if the measured workload justifies the added complexity.
>
> ### Implementation scope
>
> 1. Create a small Rust crate in a clearly isolated location, such as `rust-engine/`, adapting to the existing repository structure.
> 2. Implement only the selected computation.
> 3. Define stable input and output types and validate boundary values.
> 4. Expose a narrow WASM API. Avoid leaking internal Rust structures into the frontend.
> 5. Add a TypeScript adapter that handles module loading, errors and fallback.
> 6. Ensure the app remains functional if WASM loading fails or is unsupported.
> 7. Keep output behavior compatible with the existing TypeScript implementation.
> 8. Document how to build the WASM artifact and how the frontend consumes it.
> 9. Do not commit unnecessary build caches or generated artifacts. Follow the repository's existing artifact policy.
>
> ### Correctness and performance
>
> - Compare Rust output with the existing TypeScript implementation using a small set of relevant representative inputs.
> - Do not claim a performance improvement without a valid, repeatable comparison.
> - Avoid benchmarking unrelated application functionality.
> - Account for WASM initialization and data-conversion overhead.
> - Keep the Rust module small and dependency-light.
>
> ### Scope boundaries
>
> - Do not rewrite the application in Rust.
> - Do not migrate UI, React components, storage or networking to Rust.
> - Do not introduce a backend or native server.
> - Do not add multiple Rust crates without a concrete requirement.
> - Do not remove the TypeScript fallback.
>
> ### Verification
>
> Run only the Rust build/check for the new crate and the narrowest relevant adapter or behavior check. Run a focused equivalence check only if it can be executed directly. Do not run the full frontend test suite, unrelated Rust tests, broad benchmarks or all project checks.
>
> If the environment lacks the Rust target/toolchain, report that clearly. Do not install system-wide tools or change the developer machine without permission. Provide the exact local setup commands instead.
>
> ### Git and PR
>
> Create branch `feat/phase-15-rust-wasm-engine`, commit only Phase 15 changes, push and open a PR against the default branch. Do not merge. Ensure generated files and lockfile changes are intentional.
>
> Finish using the Standard completion report. Stop after the PR is created.

---

# Phase 16 — Performance, accessibility and responsive optimization

## Objective

Ensure the new design and interactive experiences remain fast, accessible, responsive and reliable on a range of devices.

## Prompt — copy everything below

> You are working in the existing DayFlow repository: https://github.com/grlokesh96/DayFlow.
>
> Implement **Phase 16: Performance, Accessibility and Responsive Optimization**.
>
> ### First: inspect before changing
>
> Inspect the pages and components introduced or modified in Phases 9–15, focusing on actual performance risks, accessibility gaps, large dependencies, 3D scene loading, rendering behavior and responsive layouts.
>
> Do not perform a broad rewrite. Identify concrete issues and provide a prioritized plan before editing.
>
> ### Performance scope
>
> 1. Check that 3D scenes and heavy visualization modules are lazy-loaded.
> 2. Avoid loading 3D dependencies on pages that do not need them.
> 3. Review avoidable rerenders and expensive calculations in changed components.
> 4. Ensure animation loops, observers and event listeners are cleaned up.
> 5. Reduce unnecessarily large assets and avoid introducing large textures.
> 6. Avoid unnecessary client-side JavaScript and duplicated dependencies.
> 7. Check that the Rust/WASM module is loaded only when useful and that its fallback remains functional.
> 8. Keep initial rendering useful while optional visual modules load.
>
> ### Accessibility scope
>
> 1. Verify keyboard access to navigation, dialogs, menus, calendar interactions and focus controls.
> 2. Add or correct labels and accessible names for controls.
> 3. Ensure focus indicators are visible.
> 4. Respect reduced-motion preferences throughout the application.
> 5. Ensure visual progress information is also available as text.
> 6. Check contrast for important text and control states.
> 7. Do not rely on color, hover or 3D movement as the only way to communicate information.
>
> ### Responsive scope
>
> 1. Review dashboard, calendar, focus, goals and habits at representative narrow and wide viewport sizes.
> 2. Fix horizontal overflow, clipped controls and unusable touch targets.
> 3. Provide a practical low-resource or 2D experience for devices where WebGL is unavailable or unsuitable.
> 4. Ensure dialogs, menus and navigation work on touch devices.
>
> ### Scope boundaries
>
> - Fix only verified issues.
> - Do not change business rules or data schemas.
> - Do not add a new UI framework or performance library without a concrete need.
> - Do not run broad load tests or install profiling infrastructure.
> - Do not make unsupported performance claims.
>
> ### Verification
>
> Run only targeted checks for the specific components and issues changed. Use a small number of representative viewport and interaction checks where practical. Do not run the full test suite, every E2E test, load tests or broad benchmarks. Report any checks that could not be performed.
>
> ### Git and PR
>
> Create branch `feat/phase-16-performance-accessibility`, commit only Phase 16 changes, push and open a PR against the default branch. Do not merge. Report any access blocker accurately.
>
> Finish using the Standard completion report. Stop after the PR is created.

---

# Phase 17 — Final integration and product polish

## Objective

Bring the DayFlow 2.0 improvements together, resolve integration issues and deliver a coherent product without introducing unrelated features.

## Prompt — copy everything below

> You are working in the existing DayFlow repository: https://github.com/grlokesh96/DayFlow.
>
> Implement **Phase 17: Final Integration and Product Polish**.
>
> ### First: inspect the integrated application
>
> Inspect the current default branch and the merged work from Phases 9–16. If some phase PRs have not been merged, do not assume their changes are present. Identify the actual state of the repository and report missing dependencies before proceeding.
>
> Review the application shell, dashboard, calendar, focus experience, goals and habits, motion foundation, 3D fallback paths, Rust/WASM adapter and existing persistence behavior.
>
> Provide a concise integration plan before making changes.
>
> ### Integration scope
>
> 1. Ensure navigation and shared layout are consistent across all upgraded pages.
> 2. Ensure theme tokens and light/dark themes are applied consistently.
> 3. Ensure motion patterns are consistent and reduced-motion preferences are respected.
> 4. Verify that optional 3D scenes load only where needed and have graceful fallbacks.
> 5. Verify that the Rust/WASM module does not prevent core application functionality when unavailable.
> 6. Resolve real integration defects such as broken imports, inconsistent component contracts, conflicting styles or duplicated state.
> 7. Improve loading, empty, error and fallback states where they are incomplete.
> 8. Check that existing task, calendar, focus, goal and habit workflows still connect correctly.
> 9. Preserve stored user data and compatibility with existing data.
> 10. Update concise project documentation for the final architecture and any new local setup requirements.
>
> ### Product polish
>
> - Remove only clearly obsolete code introduced by these phases and confirmed to be unused.
> - Keep visual hierarchy consistent.
> - Avoid adding new features at this stage.
> - Do not introduce speculative abstractions or broad refactors.
> - Keep the app useful without WebGL or WASM.
>
> ### Verification
>
> Perform only a small, targeted integration verification of the most important changed user flows. Do not run every test, the full E2E suite, load tests or unrelated checks. Do not rerun checks that have already passed unless an integration change affects them.
>
> If a narrow build or type check is necessary to validate an integration change, run only the relevant command and report why it was needed. Do not claim full application verification unless it was actually performed.
>
> ### Git and PR
>
> Create branch `feat/phase-17-final-integration`, commit only Phase 17 changes, push and open a PR against the default branch. Do not merge. Do not rewrite earlier phase commits. Report any GitHub access or permission blocker accurately.
>
> Finish using the Standard completion report. Stop after the PR is created.

---

# Appendix A — Commands and test discipline

The coding agent must inspect `package.json` and the actual project tooling before choosing commands. The examples below are guidance only; never run a command just because it appears here.

## Preferred verification order

1. Inspect the diff and changed files.
2. Run a directly relevant test for the changed behavior, if one exists.
3. Run a narrow type check or lint command only if relevant and available.
4. Perform a focused manual check when visual behavior is the main change.
5. Stop. Do not expand verification into unrelated suites.

## Commands that must not be run by default

- Full test suite.
- All unit and integration tests.
- Full end-to-end/browser suite.
- Load or stress tests.
- Full benchmark suite.
- Every lint or formatting command across unrelated files.
- Dependency upgrades or security audits unrelated to the phase.
- Full production build solely as a ritual when a narrower check is sufficient.

If a repository rule, CI requirement or concrete dependency change makes a broader check necessary, explain the reason and ask for approval before running expensive or unrelated checks.

## Git safety checklist

- [ ] Confirm the repository and current branch.
- [ ] Confirm the working tree before editing.
- [ ] Do not overwrite existing user changes.
- [ ] Create the phase branch from the intended base.
- [ ] Review `git diff` and `git status`.
- [ ] Stage only files belonging to this phase.
- [ ] Commit with a clear message.
- [ ] Push the phase branch.
- [ ] Open a PR against the default branch.
- [ ] Do not merge the PR.
- [ ] Report the PR URL and commit hash.

---

# Appendix B — Interactive progress log

Use this section to track actual progress. Update it manually after reviewing each PR.

| Phase | Status | Branch | PR link | Notes |
|---|---|---|---|---|
| 9 — Design foundation | Not started | — | — | |
| 10 — Motion foundation | Not started | — | — | |
| 11 — 3D dashboard | Not started | — | — | |
| 12 — Calendar and timeline | Not started | — | — | |
| 13 — Focus experience | Not started | — | — | |
| 14 — Goals and habits | Not started | — | — | |
| 15 — Rust/WASM | Not started | — | — | |
| 16 — Performance and accessibility | Not started | — | — | |
| 17 — Final integration | Not started | — | — | |

## Completion checklist

- [ ] Existing DayFlow workflows remain functional.
- [ ] Design system is consistent.
- [ ] Motion is purposeful and reduced-motion aware.
- [ ] 3D is selective, lazy-loaded and has a fallback.
- [ ] Calendar interactions preserve scheduling rules.
- [ ] Focus timer remains reliable.
- [ ] Goals and habits use authoritative existing data.
- [ ] Rust/WASM is used only where justified and has a fallback.
- [ ] Responsive and accessibility issues found during scope-limited review are addressed.
- [ ] Each phase has its own reviewed PR.
- [ ] No unwanted DevOps infrastructure or unrelated features were added.

---

**End of DayFlow 2.0 implementation guide.**

**Execution rule:** One phase per run. Review its diff and PR before moving to the next phase.
