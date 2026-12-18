import { expect, test } from '@playwright/test';

import { e2ePassword, login, registerAndLogin, signOut, uniqueEmail } from './helpers';

test.describe('authentication', () => {
  test('register, sign out, protected redirect and sign back in', async ({ page }) => {
    const { email, password } = await registerAndLogin(page, 'Ada Lovelace');

    await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
    await expect(page.getByText('Nothing tracked yet')).toBeVisible();

    await signOut(page);
    await expect(page).toHaveURL(/\/login/);

    await page.goto('/app/pipeline');
    await expect(page).toHaveURL(/\/login/);

    await login(page, email, password);
    await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
  });

  test('a wrong password keeps the visitor on the login page', async ({ page }) => {
    const { email, password } = await registerAndLogin(page, 'Wrong Password');
    await signOut(page);
    await expect(page).toHaveURL(/\/login/);

    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/app$/);

    await signOut(page);
    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByLabel('Password', { exact: true }).fill(`${e2ePassword}-nope`);
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(
      page.getByRole('alert').filter({ hasText: 'Email or password is incorrect.' }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test('the same email cannot be registered twice', async ({ page }) => {
    const { email, password } = await registerAndLogin(page, 'Duplicate Email');
    await signOut(page);
    await expect(page).toHaveURL(/\/login/);

    await page.goto('/register');
    await page.getByLabel('Name', { exact: true }).fill('Someone Else');
    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Create account' }).click();

    await expect(
      page.getByRole('alert').filter({ hasText: 'That email is already registered.' }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/register/);
  });

  test('validation errors are shown for a weak registration', async ({ page }) => {
    await page.goto('/register');
    await page.getByLabel('Name', { exact: true }).fill('Short Password');
    await page.getByLabel('Email', { exact: true }).fill(uniqueEmail('weak'));
    await page.getByLabel('Password', { exact: true }).fill('short');
    await page.getByRole('button', { name: 'Create account' }).click();

    await expect(
      page.getByRole('alert').filter({ hasText: 'Password must be at least 8 characters.' }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/register/);
  });
});