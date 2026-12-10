import { defineConfig, devices } from '@playwright/test';
import { API_PORT, e2eEnv, WEB_PORT, WEB_URL } from './env';

// Runs against the production builds: `npx turbo run build` first.
// Locally you can reuse an installed Chrome with PW_CHANNEL=chrome.
const env = { ...process.env, ...e2eEnv() } as Record<string, string>;

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  globalSetup: './global-setup.ts',
  use: {
    baseURL: WEB_URL,
    locale: 'vi-VN',
    timezoneId: 'Asia/Ho_Chi_Minh',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    ...devices['Desktop Chrome'],
    viewport: { width: 1440, height: 900 },
    ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}),
  },
  webServer: [
    {
      command: 'node dist/main.js',
      cwd: '../apps/api',
      url: `http://localhost:${API_PORT}/health`,
      env,
      timeout: 60_000,
      reuseExistingServer: false,
    },
    {
      command: `node ../../node_modules/next/dist/bin/next start -p ${WEB_PORT}`,
      cwd: '../apps/web',
      // next start must run as production; the API stays in test mode (non-secure cookies over http).
      url: `${WEB_URL}/login`,
      env: { ...env, NODE_ENV: 'production' },
      timeout: 60_000,
      reuseExistingServer: false,
    },
  ],
});
