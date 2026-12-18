import { expect, test } from '@playwright/test';

import { registerAndLogin } from './helpers';

test.describe('per-user isolation', () => {
  test('a second account cannot see or touch the first account data', async ({ page, browser }) => {
    await registerAndLogin(page, 'Alice Owner');

    await page.goto('/app/applications/new');
    await page.getByLabel('Company', { exact: true }).fill('Alice Secret Co');
    await page.getByLabel('Role', { exact: true }).fill('Backend Engineer');
    await page.getByRole('button', { name: 'Add application' }).click();
    await expect(page).toHaveURL(/\/app\/pipeline$/);

    const listResponse = await page.request.get('/api/applications');
    expect(listResponse.status()).toBe(200);
    const list = (await listResponse.json()) as { applications: Array<{ id: string }> };
    const applicationId = list.applications[0]?.id;
    expect(applicationId).toBeTruthy();

    const context = await browser.newContext();
    const pageB = await context.newPage();

    try {
      await registerAndLogin(pageB, 'Bob Intruder');

      await expect(pageB.getByText('Nothing tracked yet')).toBeVisible();
      await expect(pageB.getByText('Alice Secret Co')).toHaveCount(0);

      // Pages: 404, never the other account's data.
      const detailResponse = await pageB.goto(`/app/applications/${applicationId}`);
      expect(detailResponse?.status()).toBe(404);
      await expect(pageB.getByRole('heading', { name: 'Page not found' })).toBeVisible();
      await expect(pageB.getByText('Alice Secret Co')).toHaveCount(0);

      // API: every verb returns 404.
      expect((await pageB.request.get(`/api/applications/${applicationId}`)).status()).toBe(404);
      expect(
        (
          await pageB.request.patch(`/api/applications/${applicationId}`, {
            data: { company: 'Hijacked' },
          })
        ).status(),
      ).toBe(404);
      expect(
        (
          await pageB.request.post(`/api/applications/${applicationId}/status`, {
            data: { status: 'OFFER' },
          })
        ).status(),
      ).toBe(404);
      expect((await pageB.request.delete(`/api/applications/${applicationId}`)).status()).toBe(404);

      // Nothing changed for the owner.
      const ownerRead = await page.request.get(`/api/applications/${applicationId}`);
      expect(ownerRead.status()).toBe(200);
      const ownerBody = (await ownerRead.json()) as { application: { company: string; status: string } };
      expect(ownerBody.application.company).toBe('Alice Secret Co');
      expect(ownerBody.application.status).toBe('APPLIED');
    } finally {
      await context.close();
    }
  });
});