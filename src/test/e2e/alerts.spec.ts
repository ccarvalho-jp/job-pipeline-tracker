import { expect, test } from '@playwright/test';

import { daysAgoDate, daysAheadDate, navLink, registerAndLogin } from './helpers';

test.describe('alerts and follow-ups', () => {
  test('stale alerts and reminders reach the dashboard, and completing a reminder resolves the alert', async ({
    page,
  }) => {
    await registerAndLogin(page, 'Alert Tester');

    // An application that has not moved in 20 days.
    await page.goto('/app/applications/new');
    await page.getByLabel('Company', { exact: true }).fill('Kestrel Cloud');
    await page.getByLabel('Role', { exact: true }).fill('Senior Backend Engineer');
    await page.getByLabel('Applied date', { exact: true }).fill(daysAgoDate(20));
    await page.getByRole('button', { name: 'Add application' }).click();
    await expect(page).toHaveURL(/\/app\/pipeline$/);
    await expect(page.getByText('Stale · 20d')).toBeVisible();

    // Dashboard starts clean: the alert job has not run yet.
    await navLink(page, 'Dashboard').click();
    await expect(page.getByText(/Nothing needs attention right now/)).toBeVisible();
    await expect(page.getByText(/Email alerts are off/)).toBeVisible();

    await page.getByRole('button', { name: 'Check now' }).click();
    const alerts = page.getByTestId('alerts-list').getByTestId('alert-item');
    await expect(alerts).toHaveCount(1);
    await expect(page.getByTestId('alerts-list')).toContainText('no movement for 20 days');
    await expect(page.getByText('Checked: 1 new.')).toBeVisible();

    // Schedule a reminder that is already due, plus one in the future.
    await page.getByRole('link', { name: 'Open application' }).first().click();
    await expect(page).toHaveURL(/\/app\/applications\//);
    const applicationUrl = page.url();

    await page.getByLabel('Follow-up date', { exact: true }).fill(daysAgoDate(0));
    await page.getByLabel('Follow-up time (UTC)', { exact: true }).fill('00:00');
    await page.getByLabel('Follow-up note', { exact: true }).fill('Ping recruiter for an update');
    await page.getByRole('button', { name: 'Schedule follow-up' }).click();
    await expect(page.getByTestId('follow-up-item')).toHaveCount(1);
    await expect(
      page.getByTestId('follow-up-item').filter({ hasText: 'Ping recruiter for an update' }),
    ).toContainText('Due');

    await page.getByLabel('Follow-up date', { exact: true }).fill(daysAheadDate(3));
    await page.getByLabel('Follow-up time (UTC)', { exact: true }).fill('09:00');
    await page.getByLabel('Follow-up note', { exact: true }).fill('Check back about the interview');
    await page.getByRole('button', { name: 'Schedule follow-up' }).click();
    await expect(page.getByTestId('follow-up-item')).toHaveCount(2);

    await navLink(page, 'Dashboard').click();
    await expect(page.getByTestId('upcoming-follow-up')).toContainText(
      'Check back about the interview',
    );

    await page.getByRole('button', { name: 'Check now' }).click();
    await expect(alerts).toHaveCount(2);
    await expect(page.getByTestId('alerts-list')).toContainText(
      'Follow up with Kestrel Cloud about Senior Backend Engineer.',
    );

    // Completing the reminder resolves its alert immediately.
    await page.goto(applicationUrl);
    await page
      .getByTestId('follow-up-item')
      .filter({ hasText: 'Ping recruiter for an update' })
      .getByRole('button', { name: 'Mark done' })
      .click();
    await expect(
      page.getByTestId('follow-up-item').filter({ hasText: 'Ping recruiter for an update' }),
    ).toContainText('Done');

    await navLink(page, 'Dashboard').click();
    await expect(alerts).toHaveCount(1);
    await expect(page.getByTestId('alerts-list')).not.toContainText('Follow up with Kestrel Cloud');

    await page.getByRole('button', { name: 'Check now' }).click();
    await expect(page.getByText('Checked: 0 new.')).toBeVisible();
    await expect(alerts).toHaveCount(1);
  });
});