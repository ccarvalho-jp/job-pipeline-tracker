import { existsSync } from 'node:fs';

import { defineConfig, devices } from '@playwright/test';

if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

if (!testDatabaseUrl) {
  throw new Error('TEST_DATABASE_URL is not set. Copy .env.example to .env and start the database.');
}

const baseURL = 'http://127.0.0.1:3010';

export default defineConfig({
  testDir: './src/test/e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command:
      'mkdir -p .next/standalone/.next && cp -R .next/static .next/standalone/.next/static && PORT=3010 node .next/standalone/server.js',
    url: `${baseURL}/api/health`,
    reuseExistingServer: false,
    timeout: 180_000,
    env: {
      ...process.env,
      DATABASE_URL: testDatabaseUrl,
      AUTH_URL: baseURL,
      AUTH_SECRET: process.env.AUTH_SECRET ?? 'e2e-only-secret-change-me',
      AUTH_TRUST_HOST: 'true',
      DEMO_MODE: 'true',
      DEMO_USER_NAME: process.env.DEMO_USER_NAME ?? 'Alex Morgan',
      DEMO_USER_EMAIL: process.env.DEMO_USER_EMAIL ?? 'demo@jobtracker.dev',
      DEMO_USER_PASSWORD: process.env.DEMO_USER_PASSWORD ?? 'demo-password-123',
      RESEND_API_KEY: '',
      ALERT_EMAIL_FROM: '',
      CRON_SECRET: process.env.CRON_SECRET ?? 'e2e-cron-secret',
    },
  },
});
