import { defineConfig } from '@playwright/test';

const baseURL = process.env.OD_TEST_URL || 'http://127.0.0.1:5186';
export default defineConfig({
  testDir: './tests',
  timeout: 120000, expect: { timeout: 30000 },
  use: {
    baseURL,
    channel: 'chrome',
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
      : undefined,
  },
  webServer: process.env.OD_TEST_URL ? undefined : {
    command: 'npm run dev -- --host 127.0.0.1 --port 5186 --strictPort',
    url: baseURL,
    reuseExistingServer: true,
  },
});

