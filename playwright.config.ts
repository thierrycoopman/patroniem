import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'e2e',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: 'http://127.0.0.1:4189', channel: process.env.BROWSER_CHANNEL, trace: 'on-first-retry' },
  webServer: {
    command: 'npm start',
    env: { PORT: '4189', PATRONIEM_TEST: '1' },
    url: 'http://127.0.0.1:4189',
    reuseExistingServer: false,
  },
  outputDir: '.local/test-results',
  timeout: 12000,
})
