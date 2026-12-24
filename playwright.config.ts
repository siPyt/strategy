import { defineConfig } from '@playwright/test';
const preview = process.env['PLAYWRIGHT_BASE_URL'];
const local = 'http://127.0.0.1:4200';
export default defineConfig({
  testMatch: '**/*.spec.ts',
  testDir: 'tests',
  use: { channel: 'chrome', baseURL: preview || local },
  webServer: preview ? undefined : { command: 'npm start', url: local, reuseExistingServer: true },
  timeout: 25000,
  workers: 2,
});
