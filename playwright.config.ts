import { defineConfig } from "@playwright/test";

/**
 * Browser & accessibility audit for Phases 11–14.
 * Uses the system Chromium when PLAYWRIGHT_CHROMIUM_PATH is set
 * (Alpine/musl environments cannot run Playwright's glibc builds);
 * otherwise Playwright's bundled Chromium. No browser is downloaded
 * by this config.
 */
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_PATH;

export default defineConfig({
  testDir: "./tests",
  timeout: 90_000,
  expect: { timeout: 10_000 },
  workers: 1,
  reporter: [["list"]],
  outputDir: "test-results",
  use: {
    baseURL: "http://127.0.0.1:3112",
    launchOptions: {
      ...(executablePath ? { executablePath } : {}),
      args: ["--no-sandbox"],
    },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "desktop-chromium",
      use: { viewport: { width: 1280, height: 800 } },
    },
    {
      name: "mobile-chromium",
      use: { viewport: { width: 375, height: 667 }, hasTouch: true },
    },
  ],
  webServer: {
    command: "npm run build && npx next start -p 3112",
    url: "http://127.0.0.1:3112",
    reuseExistingServer: false,
    timeout: 300_000,
  },
});
