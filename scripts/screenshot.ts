/**
 * Captures the screenshots used in the README.
 *
 *   1. Have the app running with the demo account seeded:
 *        npm run db:seed && npm run build && npm run start -- --port 3010
 *   2. npm run screenshots
 *
 * Override the target with APP_URL=http://localhost:3010 npm run screenshots
 */
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

import { chromium, type Browser } from '@playwright/test';

const baseUrl = (process.env.APP_URL ?? 'http://127.0.0.1:3010').replace(/\/$/, '');
const outDir = process.env.SCREENSHOT_DIR ?? path.join('docs', 'screenshots');

async function openDemoDesk(browser: Browser) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 960 },
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();

  await page.goto(baseUrl, { waitUntil: 'networkidle' });
  await page.screenshot({ path: path.join(outDir, 'landing.png') });

  await page.getByRole('button', { name: 'Try the demo' }).first().click();
  await page.waitForURL('**/app');
  await page.waitForLoadState('networkidle');

  return { context, page };
}

async function main() {
  await mkdir(outDir, { recursive: true });

  const browser = await chromium.launch();
  try {
    const { context, page } = await openDemoDesk(browser);

    await page.screenshot({ path: path.join(outDir, 'dashboard.png'), fullPage: true });

    await page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Pipeline', exact: true }).click();
    await page.waitForURL('**/app/pipeline');
    await page.locator('article[data-application-id]').first().waitFor();
    await page.screenshot({ path: path.join(outDir, 'pipeline.png') });

    await page.locator('article[data-application-id] a').first().click();
    await page.waitForURL('**/app/applications/**');
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: path.join(outDir, 'application.png'), fullPage: true });

    // Reuse the signed-in demo session for a mobile capture.
    const storage = await context.storageState();
    await context.close();

    const mobile = await browser.newContext({
      storageState: storage,
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const mobilePage = await mobile.newPage();
    await mobilePage.goto(`${baseUrl}/app/pipeline`, { waitUntil: 'networkidle' });
    await mobilePage.screenshot({ path: path.join(outDir, 'pipeline-mobile.png') });
    await mobile.close();
  } finally {
    await browser.close();
  }

  console.log(`Screenshots written to ${outDir}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});