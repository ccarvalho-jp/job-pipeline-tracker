import { expect, test } from '@playwright/test';

import { registerAndLogin } from './helpers';

test.describe('job URL import', () => {
  test('falls back to manual entry when the page cannot be read', async ({ page }) => {
    await registerAndLogin(page, 'Import Tester');
    await page.goto('/app/applications/new');

    await page
      .getByLabel('Job URL', { exact: true })
      .fill('https://nonexistent.invalid/jobs/123');
    await page.getByRole('button', { name: 'Autofill from URL' }).click();

    await expect(page.getByText(/Fill in the details manually/)).toBeVisible();
    await expect(page.getByLabel('Company', { exact: true })).toHaveValue('');

    await page.getByLabel('Company', { exact: true }).fill('Vela Logistics');
    await page.getByLabel('Role', { exact: true }).fill('Platform Engineer');
    await page.getByRole('button', { name: 'Add application' }).click();

    await expect(page).toHaveURL(/\/app\/pipeline$/);
    await expect(page.getByText('Vela Logistics')).toBeVisible();
  });

  test('rejects a non-URL value before calling the importer', async ({ page }) => {
    await registerAndLogin(page, 'Import Validation');
    await page.goto('/app/applications/new');

    await page.getByLabel('Job URL', { exact: true }).fill('not a link');
    await page.getByRole('button', { name: 'Autofill from URL' }).click();
    await expect(page.getByText(/Fill in the details manually/)).toBeVisible();
  });
});