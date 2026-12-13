import { defineConfig } from '@playwright/test'

process.env.PATRONIEM_TEST = '1'

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 3,
  timeout: 30_000,
  outputDir: '.local/test-results',
  use: {
    browserName: 'chromium',
    channel: process.env.BROWSER_CHANNEL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 900 } } },
    { name: 'mobile-390', use: { viewport: { width: 390, height: 844 }, hasTouch: true } },
    { name: 'mobile-320', use: { viewport: { width: 320, height: 720 }, hasTouch: true } },
  ],
})
