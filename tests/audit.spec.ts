import { test, expect, chromium, type Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Phase 11–14 browser verification + WCAG 2.2 AA audit.
 * Data is seeded through the app's own localStorage keys (same keys and
 * JSON encoding as src/lib/storage.ts) so flows run against real stores.
 */

const pad = (n: number) => String(n).padStart(2, "0");
const keyOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = keyOf(new Date());
const tomorrow = keyOf(new Date(Date.now() + 86_400_000));
/** Next Mon–Fri date: default scheduling preferences treat weekends as non-working. */
const nextWorkingDay = (() => {
  const d = new Date(Date.now() + 86_400_000);
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
  return keyOf(d);
})();
const yesterday = keyOf(new Date(Date.now() - 86_400_000));

function task(over: Record<string, unknown> = {}) {
  return {
    id: "t1",
    title: "Audit task one",
    description: "",
    date: today,
    startTime: "09:00",
    endTime: "10:00",
    category: "work",
    priority: "medium",
    status: "not-started",
    deadline: null,
    goalId: null,
    notes: "",
    completedAt: null,
    createdAt: "2027-01-01T00:00:00.000Z",
    updatedAt: "2027-01-01T00:00:00.000Z",
    ...over,
  };
}

function calendarEvent(over: Record<string, unknown> = {}) {
  return {
    id: "e1",
    title: "Audit event",
    description: "",
    category: "work",
    startDate: today,
    startTime: "09:30",
    endDate: today,
    endTime: "10:30",
    location: "",
    color: "sky",
    allDay: false,
    recurrence: null,
    exceptions: [],
    overrides: {},
    reminders: [],
    notes: "",
    createdAt: "2027-01-01T00:00:00.000Z",
    updatedAt: "2027-01-01T00:00:00.000Z",
    ...over,
  };
}

async function seed(page: Page, data: Record<string, unknown>) {
  // addInitScript runs on every navigation incl. reloads; guard with
  // sessionStorage so persistence-after-reload assertions test the app,
  // not the harness re-seeding over saved state.
  await page.addInitScript((d) => {
    if (window.sessionStorage.getItem("dayflow-audit-seeded")) return;
    window.sessionStorage.setItem("dayflow-audit-seeded", "1");
    for (const [k, v] of Object.entries(d)) {
      window.localStorage.setItem(k, JSON.stringify(v));
    }
  }, data);
}

interface AxeViolation {
  id: string;
  help: string;
  impact?: string | null;
  nodes: unknown[];
}

async function axeSerious(page: Page): Promise<AxeViolation[]> {
  await page.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
  const violations = await page.evaluate(async (): Promise<AxeViolation[]> => {
    const axe = (
      window as unknown as {
        axe: {
          run: (
            el: Document,
            opts: unknown,
          ) => Promise<{ violations: AxeViolation[] }>;
        };
      }
    ).axe;
    const result = await axe.run(document, {
      runOnly: {
        type: "tag",
        values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"],
      },
    });
    return result.violations;
  });
  return violations.filter(
    (v: AxeViolation) => v.impact === "serious" || v.impact === "critical",
  );
}

const ROUTES = [
  { path: "/", name: "Today" },
  { path: "/calendar", name: "Calendar" },
  { path: "/focus", name: "Focus" },
  { path: "/goals", name: "Goals" },
  { path: "/settings", name: "Settings" },
];

test.describe("Accessibility audit (WCAG 2.2 AA)", () => {
  test.beforeEach(async ({}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "desktop-only scenario");
  });

  for (const route of ROUTES) {
    test(`axe: ${route.name} has zero serious/critical violations`, async ({ page }) => {
      await page.goto(route.path);
      await page.waitForLoadState("networkidle");
      const serious = await axeSerious(page);
      if (serious.length) {
        mkdirSync("test-results", { recursive: true });
        writeFileSync(
          join("test-results", `axe-${route.name.toLowerCase()}.json`),
          JSON.stringify(serious, null, 2),
        );
      }
      expect(serious.map((v) => `${v.id}: ${v.help} (${v.nodes.length} nodes)`), JSON.stringify(serious.map((v) => v.id))).toEqual([]);
    });
  }
});

test.describe("Phase 11 — 3D progress orb", () => {
  test.beforeEach(async ({}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "desktop-only scenario");
  });

  test("renders canvas bound to 50% completion, no WebGL errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await seed(page, {
      "dayflow:tasks": [
        task({ id: "t1", status: "completed" }),
        task({ id: "t2", title: "Audit task two", startTime: "10:00", endTime: "11:00", status: "completed" }),
        task({ id: "t3", title: "Audit task three", startTime: "11:00", endTime: "12:00" }),
        task({ id: "t4", title: "Audit task four", startTime: "12:00", endTime: "13:00" }),
      ],
    });
    await page.goto("/");
    // Some CI/headless Chromium builds ship without WebGL/SwiftShader.
    // There the 2D fallback is the correct, verified behavior; the canvas
    // assertions below run wherever WebGL actually exists.
    const hasWebgl = await page.evaluate(() => {
      const c = document.createElement("canvas");
      return Boolean(c.getContext("webgl2") ?? c.getContext("webgl"));
    });
    if (!hasWebgl) {
      await expect(page.getByRole("img", { name: /paper sunrise/i })).toBeVisible();
      await expect(page.locator("canvas")).toHaveCount(0);
      expect(errors.filter((e) => /webgl|three/i.test(e))).toEqual([]);
      return;
    }
    const canvas = page.locator("canvas").first();
    await expect(canvas).toBeVisible({ timeout: 15_000 });
    const box = await canvas.boundingBox();
    expect(box?.width ?? 0).toBeGreaterThan(100);
    await expect(page.getByText(/Daily progress visualization: 50% complete/)).toBeAttached();
    // Pointer parallax: move across the hero, scene must stay healthy.
    await page.mouse.move(900, 300);
    await page.mouse.move(700, 200);
    await page.waitForTimeout(400);
    await expect(canvas).toBeVisible();
    await page.screenshot({ path: "test-results/orb-desktop.png" });
    expect(errors.filter((e) => /webgl|three/i.test(e))).toEqual([]);
    expect(errors).toEqual([]);
  });

  test("fallback renders when WebGL is unavailable", async () => {
    const browser = await chromium.launch({
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH,
      args: ["--no-sandbox", "--disable-webgl", "--disable-gpu"],
    });
    try {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const page = await ctx.newPage();
      await seed(page, { "dayflow:tasks": [task({})] });
      await page.goto("/");
      await expect(page.getByRole("img", { name: /paper sunrise/i })).toBeVisible();
      await expect(page.locator("canvas")).toHaveCount(0);
      await ctx.close();
    } finally {
      await browser.close();
    }
  });
});

test.describe("Phase 11 — reduced motion", () => {
  test.beforeEach(async ({}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "desktop-only scenario");
  });

  test.use({ reducedMotion: "reduce" });
  test("orb falls back to 2D under prefers-reduced-motion", async ({ page }) => {
    await seed(page, { "dayflow:tasks": [task({})] });
    await page.goto("/");
    await expect(page.getByRole("img", { name: /paper sunrise/i })).toBeVisible();
    await expect(page.locator("canvas")).toHaveCount(0);
  });
});

test.describe("Phase 12 — calendar", () => {
  test.beforeEach(async ({}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "desktop-only scenario");
  });

  test("navigation, conflict panel, reschedule preview + apply, persistence", async ({ page }) => {
    await seed(page, {
      "dayflow:tasks": [task({})],
      "dayflow:calendar-events": [
        calendarEvent({}),
        calendarEvent({ id: "e2", title: "Audit event two", startTime: "09:45", endTime: "10:15" }),
      ],
    });
    await page.goto("/calendar");
    await expect(page.getByText(/Selected day|Daily progress/)).toBeVisible();

    // View switching: week then back to day.
    await page.getByRole("button", { name: "Week", exact: true }).click();
    await expect(page.getByRole("button", { name: /Audit task one/ }).first()).toBeVisible();
    await page.getByRole("button", { name: "Day", exact: true }).click();
    await expect(page.locator(`button[aria-label*="Audit task one"]`).first()).toBeVisible();

    // Conflict panel for the seeded overlap (task 09:00-10:00 vs events).
    const conflictPanel = page.getByText(/Scheduling conflicts in this view/);
    await expect(conflictPanel).toBeVisible({ timeout: 15_000 });
    await page.screenshot({ path: "test-results/calendar-conflicts.png" });

    // Keyboard-accessible reschedule path: details -> Reschedule -> preview -> apply.
    await page.locator(`button[aria-label*="Audit task one"]`).first().click();
    await expect(page.getByRole("dialog")).toContainText("Audit task one");
    await page.getByRole("button", { name: /Reschedule/ }).click();
    await page.locator("#reschedule-date").fill(nextWorkingDay);
    await page.getByRole("button", { name: /Preview reschedule/ }).click();
    await expect(page.getByRole("dialog", { name: "Review reschedule" })).toBeVisible();
    await page.getByRole("button", { name: /Apply changes/ }).click();
    await expect(page.getByText(/rescheduled/i).first()).toBeVisible({ timeout: 15_000 });

    // Persistence: still moved after reload, shown on the new day's view.
    await page.reload();
    await page.getByRole("button", { name: "Day", exact: true }).click();
    await page.locator('input[type="date"][aria-label="Choose calendar date"]').fill(nextWorkingDay);
    await expect(page.locator(`button[aria-label*="Audit task one"]`).first()).toBeVisible();
  });

  test("cancel path leaves the schedule untouched", async ({ page }) => {
    await seed(page, { "dayflow:tasks": [task({})] });
    await page.goto("/calendar");
    await page.getByRole("button", { name: "Day", exact: true }).click();
    await page.locator(`button[aria-label*="Audit task one"]`).first().click();
    await page.getByRole("button", { name: /Reschedule/ }).click();
    await page.locator("#reschedule-date").fill(tomorrow);
    await page.getByRole("button", { name: /Preview reschedule/ }).click();
    await page.getByRole("button", { name: /Restore previous schedule|Cancel/ }).first().click();
    await page.reload();
    await page.getByRole("button", { name: "Day", exact: true }).click();
    await expect(page.locator(`button[aria-label*="Audit task one"]`).first()).toBeVisible();
  });
});

test.describe("Phase 13 — focus mode", () => {
  test.beforeEach(async ({}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "desktop-only scenario");
  });

  test("start/pause/resume/skip/end, refresh persistence, escape exits overlay", async ({ page }) => {
    await page.goto("/focus");
    await page.getByRole("button", { name: /15 min/ }).click();
    await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
    const timerText = page.getByRole("timer");
    await expect(timerText).toHaveText(/^\d{2}:\d{2}$/);
    const first = (await timerText.textContent()) ?? "99:99";
    await expect.poll(async () => (await timerText.textContent()) !== first).toBeTruthy();
    // Document title mirrors the countdown while running.
    expect(await page.title()).toContain("·");

    await page.getByRole("button", { name: "Pause" }).click();
    await expect(page.getByText("Paused", { exact: true }).first()).toBeVisible();
    const pausedText = await timerText.textContent();
    await page.waitForTimeout(1200);
    expect(await timerText.textContent()).toBe(pausedText);

    await page.getByRole("button", { name: "Resume" }).click();
    await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();

    // Refresh preserves the running session (timestamp-based).
    await page.reload();
    await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
    await expect(page.getByRole("timer")).toHaveText(/^\d{2}:\d{2}$/);

    // Distraction-free overlay + Escape.
    await page.getByRole("button", { name: /Distraction-free/ }).click();
    const overlay = page.getByRole("dialog", { name: "Distraction-free focus" });
    await expect(overlay).toBeVisible();
    await page.screenshot({ path: "test-results/focus-overlay.png" });
    await page.keyboard.press("Escape");
    await expect(overlay).toBeHidden();

    // Skip advances to a break; End returns to ready.
    await page.getByRole("button", { name: "Skip" }).first().click();
    await expect(page.getByText(/Short break|Long break/).first()).toBeVisible();
    await page.getByRole("button", { name: /End session/ }).click();
    await expect(page.getByText("Paused", { exact: true }).first()).toBeHidden();
  });
});

test.describe("Phase 14 — goals & habits", () => {
  test.beforeEach(async ({}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "desktop-only scenario");
  });

  const goal = {
    id: "g1", title: "Audit goal", description: "", category: "health",
    type: "long-term", priority: "high", startDate: today, targetDate: null,
    progress: 10, progressMode: "milestones", status: "in-progress", notes: "",
    color: "accent", reminders: [], createdAt: "", updatedAt: "", completedAt: null,
    milestones: [
      { id: "m1", title: "Quarter", description: "", targetDate: null, status: "completed", completedAt: today, progress: 100, order: 0, reminders: [] },
      { id: "m2", title: "Half", description: "", targetDate: null, status: "in-progress", completedAt: null, progress: 40, order: 1, reminders: [] },
      { id: "m3", title: "Three quarters", description: "", targetDate: null, status: "not-started", completedAt: null, progress: 0, order: 2, reminders: [] },
      { id: "m4", title: "Finish", description: "", targetDate: null, status: "not-started", completedAt: null, progress: 0, order: 3, reminders: [] },
    ],
  };
  const habit = {
    id: "h1", name: "Audit habit", description: "", category: "mind", icon: "book",
    color: "sky", trackingType: "boolean", targetValue: 1, unit: "",
    frequency: { kind: "daily", weekdays: [], weeklyTarget: 0, monthDays: [], monthlyTarget: 0 },
    preferredTime: null, startDate: yesterday, endDate: null, reminders: [],
    goalId: null, schedule: null, status: "active", createdAt: "", updatedAt: "",
  };
  const entry = (date: string) => ({
    id: `habit-entry:h1:${date}`, habitId: "h1", date, value: 1,
    completed: true, skipped: false, note: "", updatedAt: date,
  });

  test("goal ring + milestones render; habit complete/undo persists; heatmap opens", async ({ page }) => {
    await seed(page, {
      "dayflow:goals": [goal],
      "dayflow:habits": [habit],
      "dayflow:habit-entries": [entry(yesterday)],
      "dayflow:tasks": [task({ goalId: "g1" })],
    });
    await page.goto("/goals");
    await expect(page.getByText("Audit goal")).toBeVisible();
    const ring = page.getByRole("progressbar", { name: /Audit goal progress/ });
    await expect(ring).toBeVisible();
    await expect(ring).toHaveAttribute("aria-valuenow", "25");

    await page.getByRole("tab", { name: "Habits" }).click();
    await expect(page.getByText("Audit habit").first()).toBeVisible();
    await page.getByRole("button", { name: /Mark complete/ }).click();
    await expect(page.getByText("Done", { exact: true })).toBeVisible();
    await page.reload();
    await page.getByRole("tab", { name: "Habits" }).click();
    await expect(page.getByText("Audit habit").first()).toBeVisible();
    await expect(page.getByText("Done", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: /Undo/ }).click();
    await expect(page.getByText("Done", { exact: true })).toBeHidden();

    await page.getByRole("button", { name: /Open history for Audit habit/ }).click();
    const heatmap = page.getByRole("dialog").filter({ hasText: "Audit habit history" });
    await expect(heatmap).toBeVisible();
    // Seeded completion is yesterday, which is in the previous month view.
    await heatmap.getByRole("button", { name: "Previous month" }).click();
    await expect(
      heatmap.locator(`button[aria-label="${yesterday}: completed"]`),
    ).toBeVisible();
    await page.screenshot({ path: "test-results/habit-heatmap.png" });
  });
});

test.describe("Keyboard navigation", () => {
  test.beforeEach(async ({}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "desktop-only scenario");
  });

  test("skip link is focusable and jumps to main content", async ({ page }) => {
    await page.goto("/settings");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to main content" });
    await expect(skip).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main-content")).toBeVisible();
    const focusedId = await page.evaluate(() => document.activeElement?.id ?? "");
    expect(focusedId === "main-content" || focusedId === "").toBeTruthy();
  });

  test("sidebar route links are keyboard activatable", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Primary" }).first();
    const link = nav.getByRole("link", { name: "Calendar", exact: true });
    await link.focus();
    await expect(link).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/calendar/);
    await expect(page.getByRole("heading", { name: "Calendar" })).toBeVisible();
  });

  test("Escape closes dialogs; focus is not trapped in the page", async ({ page }) => {
    await seed(page, { "dayflow:tasks": [task({})] });
    await page.goto("/calendar");
    await page.getByRole("button", { name: "Day", exact: true }).click();
    await page.locator(`button[aria-label*="Audit task one"]`).first().click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    // Focus returns to the trigger that opened the dialog (Modal restore),
    // and Tab can move on from there — no trap, no lost focus.
    await expect(page.locator(`button[aria-label*="Audit task one"]`).first()).toBeFocused();
    await page.keyboard.press("Tab");
    const active = await page.evaluate(() => document.activeElement?.tagName ?? "");
    expect(active).not.toBe("BODY");
  });
});

test.describe("Responsive & zoom", () => {
  for (const width of [375, 768, 640]) {
    test(`no horizontal overflow at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      for (const route of ROUTES) {
        await page.goto(route.path);
        await page.waitForLoadState("networkidle");
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(overflow, `${route.path} at ${width}px overflows by ${overflow}px`).toBeLessThanOrEqual(1);
      }
    });
  }
});
