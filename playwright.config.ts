import { defineConfig, devices } from '@playwright/test';

// Needs a running local Supabase and a fresh build: `npm run db:start && npm run build`.
export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  timeout: 90_000,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:3000', locale: 'uz-UZ', timezoneId: 'Asia/Tashkent', trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: devices['Desktop Chrome'] },
    { name: 'mobile', use: devices['Pixel 7'], testMatch: /public\.spec\.ts/ },
  ],
  webServer: [
    {
      command: 'node --env-file=apps/api/.env apps/api/dist/main.js',
      url: 'http://localhost:4000/health',
      env: { NODE_ENV: 'test' },
      reuseExistingServer: false,
    },
    { command: 'node scripts/serve-static.mjs apps/web/out 3000', url: 'http://localhost:3000/uz/', reuseExistingServer: false },
  ],
});
