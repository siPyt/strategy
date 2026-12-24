import { defineConfig } from '@playwright/test';
export default defineConfig({
  testMatch: '**/*.spec.ts',
  testDir: 'tests',
  use: { channel: 'chrome', baseURL: 'http://127.0.0.1:4200' },
  webServer: { command: 'npm start', url: 'http://127.0.0.1:4200', reuseExistingServer: true },
  timeout: 15000,
});
