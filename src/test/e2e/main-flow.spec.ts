import { expect, test } from '@playwright/test';

import { dragCardToColumn, navLink, registerAndLogin } from './helpers';

test.describe('main flow', () => {
  test('create an application, move it on the board, see it on the dashboard and in the history', async ({
    page,
  }) => {
    await registerAndLogin(page, 'Grace Hopper');
    await expect(page.getByText('Nothing tracked yet')).toBeVisible();

    await page.goto('/app/applications/new');
    await page.getByLabel('Company', { exact: true }).fill('Kestrel Cloud');
    await page.getByLabel('Role', { exact: true }).fill('Senior Backend Engineer');
    await page.getByLabel('Portal', { exact: true }).selectOption({ label: 'LinkedIn' });
    await page.getByLabel('Stack', { exact: true }).fill('TypeScript, Node.js, PostgreSQL');
    await page.getByLabel('Salary', { exact: true }).fill('R$ 12.000 / month');
    await page.getByLabel('Applied date', { exact: true }).fill(new Date().toISOString().slice(0, 10));
    await page.getByLabel('Notes', { exact: true }).fill('Recruiter reached out on LinkedIn.');
    await page.getByRole('button', { name: 'Add application' }).click();

    await expect(page).toHaveURL(/\/app\/pipeline$/);

    const applied = page.getByTestId('column-APPLIED');
    const card = applied.locator('article[data-application-id]').filter({ hasText: 'Kestrel Cloud' });
    await expect(card).toBeVisible();
    await expect(card).toContainText('Senior Backend Engineer');
    await expect(card).toContainText('LinkedIn');

    const screening = page.getByTestId('column-SCREENING');
    await dragCardToColumn(page, card, screening);

    await expect(page.getByText('Kestrel Cloud moved from Applied to Screening.')).toBeVisible();
    await expect(
      screening.locator('article[data-application-id]').filter({ hasText: 'Kestrel Cloud' }),
    ).toBeVisible();
    await expect(applied.getByText('Kestrel Cloud')).toHaveCount(0);

    // Persisted after a full reload.
    await page.reload();
    await expect(
      page
        .getByTestId('column-SCREENING')
        .locator('article[data-application-id]')
        .filter({ hasText: 'Kestrel Cloud' }),
    ).toBeVisible();

    // Detail page: history records both steps.
    await page
      .getByTestId('column-SCREENING')
      .getByRole('link', { name: 'Kestrel Cloud' })
      .click();
    await expect(page).toHaveURL(/\/app\/applications\//);
    await expect(page.getByRole('heading', { name: 'Kestrel Cloud', level: 1 })).toBeVisible();
    await expect(page.getByTestId('transition-item')).toHaveCount(2);
    await expect(page.getByTestId('transition-list')).toContainText('Added as Applied');
    await expect(page.getByTestId('transition-list')).toContainText('Applied → Screening');

    // Dashboard reflects the application and the response.
    await navLink(page, 'Dashboard').click();
    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByTestId('stat-total')).toHaveText('1');
    await expect(page.getByTestId('stat-response-rate')).toHaveText('100%');
    await expect(page.getByTestId('status-row-SCREENING')).toContainText('1');
    await expect(page.getByTestId('portal-row-LINKEDIN')).toContainText('100%');
    await expect(page.getByTestId('weekly-chart')).toBeVisible();

    // Move with the accessible select, then reopen through the dialog.
    await navLink(page, 'Pipeline').click();
    const moveSelect = page.getByLabel('Move Kestrel Cloud (Senior Backend Engineer)');
    await moveSelect.selectOption('REJECTED');
    await expect(
      page
        .getByTestId('column-REJECTED')
        .locator('article[data-application-id]')
        .filter({ hasText: 'Kestrel Cloud' }),
    ).toBeVisible();

    const moveBackSelect = page.getByLabel('Move Kestrel Cloud (Senior Backend Engineer)');
    await moveBackSelect.selectOption('SCREENING');
    const dialog = page.getByRole('dialog', { name: 'Reopen this application?' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Reopen application' }).click();

    await expect(
      page
        .getByTestId('column-SCREENING')
        .locator('article[data-application-id]')
        .filter({ hasText: 'Kestrel Cloud' }),
    ).toBeVisible();
  });

  test('search narrows the board', async ({ page }) => {
    await registerAndLogin(page, 'Search Tester');

    for (const [company, role] of [
      ['Kestrel Cloud', 'Backend Engineer'],
      ['Aurora Health', 'Data Engineer'],
    ] as const) {
      await page.goto('/app/applications/new');
      await page.getByLabel('Company', { exact: true }).fill(company);
      await page.getByLabel('Role', { exact: true }).fill(role);
      await page.getByRole('button', { name: 'Add application' }).click();
      await expect(page).toHaveURL(/\/app\/pipeline$/);
    }

    await page.getByLabel('Search applications').fill('aurora');
    await expect(page.getByText('1 of 2 applications', { exact: true })).toBeVisible();
    await expect(page.getByText('Kestrel Cloud')).toHaveCount(0);
    await expect(page.getByText('Aurora Health')).toBeVisible();

    await page.getByLabel('Search applications').fill('');
    await expect(page.getByText('2 applications', { exact: true })).toBeVisible();
  });
});