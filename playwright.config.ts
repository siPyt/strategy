import { defineConfig } from '@playwright/test';
const preview = process.env['PLAYWRIGHT_BASE_URL'];
const local = 'http://127.0.0.1:4200';
const baseURL = preview || local;
const origin = new URL(baseURL).origin;
export default defineConfig({
  testMatch: '**/*.spec.ts',
  testDir: 'tests',
  use: {
    channel: 'chrome',
    baseURL,
    storageState: {
      cookies: [],
      origins: [
        {
          origin,
          localStorage: [{ name: 'battleground.auth.v1', value: 'war-room-authorized-v1' }],
        },
      ],
    },
  },
  webServer: preview ? undefined : { command: 'npm start', url: local, reuseExistingServer: true },
  timeout: 25000,
  workers: 2,
});
