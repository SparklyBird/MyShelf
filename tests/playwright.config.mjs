import { defineConfig } from '@playwright/test';

// Uses a browser that is already installed: Edge on Windows, Chrome elsewhere.
const browser = process.env.BROWSER_PATH ? { launchOptions: { executablePath: process.env.BROWSER_PATH } }
  : { channel: process.platform === 'win32' ? 'msedge' : 'chrome' };

export default defineConfig({
  testDir: '.',
  outputDir: 'results',
  fullyParallel: true,
  workers: 2,                       // each one runs its own copy of the app
  retries: process.env.CI ? 1 : 0,
  timeout: 45_000,
  expect: { timeout: 7_000 },
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: { ...browser, viewport: { width: 1280, height: 800 }, locale: 'en-US', actionTimeout: 8_000, screenshot: 'only-on-failure', trace: 'retain-on-failure' },
});
