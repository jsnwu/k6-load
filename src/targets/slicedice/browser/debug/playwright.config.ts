import { defineConfig, devices } from '@playwright/test';

/**
 * Local UI checks only (not part of k6 bundle). Run from repo root:
 *   npm run slicedice:browser:debug
 * First time: `npx playwright install chromium`
 * Headless: `PLAYWRIGHT_HEADLESS=1` (or CI).
 */
export default defineConfig({
  testDir: '.',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: {
    headless: !!process.env.CI || process.env.PLAYWRIGHT_HEADLESS === '1',
    viewport: { width: 1280, height: 720 },
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
