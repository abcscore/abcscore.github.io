/**
 * Playwright configuration - the program in real browsers, from the exported
 * site in `out/` (`npm run build` first).
 *
 * @module
 */
import { defineConfig, devices } from "@playwright/test";

/** Not the one of the dev server, so both can run. */
const PORT = 3210;
const SITE = `http://127.0.0.1:${PORT}`;

/** The width of a phone, in pixels. */
const PHONE = { width: 390, height: 844 };

const onCi = Boolean(process.env.CI);

export default defineConfig({
  testDir: "e2e",
  outputDir: "test-results",
  fullyParallel: true,
  forbidOnly: onCi,
  retries: onCi ? 1 : 0,
  reporter: "list",
  use: {
    baseURL: SITE,
    locale: "de-DE",
    // A kept page would come from the cache instead of the new build.
    serviceWorkers: "block",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "chromium", use: devices["Desktop Chrome"] },
    { name: "firefox", use: devices["Desktop Firefox"] },
    // The engine of Safari.
    { name: "webkit", use: devices["Desktop Safari"] },
    {
      name: "phone",
      use: { ...devices["Desktop Chrome"], viewport: PHONE, hasTouch: true },
    },
  ],
  webServer: {
    command: `node scripts/serve-export.mjs ${PORT}`,
    url: SITE,
    reuseExistingServer: false,
  },
});
