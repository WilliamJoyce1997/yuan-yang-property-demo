import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  timeout: 60000,
  use: {
    baseURL: process.env.DEMO_URL || 'http://127.0.0.1:5178/',
    channel: process.env.BROWSER_CHANNEL || 'chrome',
    viewport: { width: 390, height: 844 },
    locale: 'zh-CN',
  },
  webServer: process.env.DEMO_URL
    ? undefined
    : {
        command: 'pnpm dev --host 127.0.0.1 --port 5178 --strictPort',
        url: 'http://127.0.0.1:5178',
        reuseExistingServer: true,
      },
})
