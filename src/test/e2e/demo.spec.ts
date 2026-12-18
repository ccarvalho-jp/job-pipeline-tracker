import { expect, test } from '@playwright/test';

import { navLink } from './helpers';

test.describe('public demo', () => {
  test('the one-click demo opens the seeded account', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    await page.getByRole('button', { name: 'Try the demo' }).first().click();
    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();

    await expect(page.getByTestId('stat-total')).toHaveText('40');
    await expect(page.getByTestId('alerts-list').getByTestId('alert-item').first()).toBeVisible();
    await expect(page.getByTestId('upcoming-follow-up').first()).toBeVisible();

    await navLink(page, 'Pipeline').click();
    await expect(page).toHaveURL(/\/app\/pipeline$/);
    await expect(page.locator('article[data-application-id]')).toHaveCount(40);
    await expect(page.getByTestId('column-OFFER').locator('article[data-application-id]')).toHaveCount(2);
    await expect(page.getByTestId('column-INTERVIEW').locator('article[data-application-id]')).toHaveCount(6);
    await expect(page.getByTestId('column-REJECTED').locator('article[data-application-id]')).toHaveCount(12);

    await navLink(page, 'Resumes').click();
    await expect(page).toHaveURL(/\/app\/resumes$/);
    await expect(page.getByTestId('resume-item')).toHaveCount(3);
  });
});