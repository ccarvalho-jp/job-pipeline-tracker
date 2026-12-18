import { expect, type Locator, type Page } from '@playwright/test';

export const e2ePassword = 'e2e-password-123';

export function uniqueEmail(prefix = 'e2e'): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
}

export function daysAgoDate(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
}

export function daysAheadDate(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

/** A minimal but real PDF (starts with %PDF- and ends with %%EOF). */
export function samplePdfBuffer(label = 'E2E Resume'): Buffer {
  return Buffer.from(
    `%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [] /Count 0 >>\nendobj\n% ${label}\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n`,
    'latin1',
  );
}

export async function registerAndLogin(
  page: Page,
  name = 'E2E Person',
): Promise<{ email: string; password: string }> {
  const email = uniqueEmail();
  const password = e2ePassword;

  await page.goto('/register');
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page).toHaveURL(/\/app$/);
  return { email, password };
}

export async function login(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/app$/);
}

export type NewApplicationInput = {
  company: string;
  role: string;
  portal?: string;
  url?: string;
  stack?: string;
  salary?: string;
  appliedAt?: string;
  status?: string;
  resumeName?: string;
  notes?: string;
};

/** Fills the "New application" form from the dashboard CTA and submits it. */
export async function createApplication(page: Page, input: NewApplicationInput): Promise<void> {
  await page.goto('/app/applications/new');
  await expect(page).toHaveURL(/\/app\/applications\/new$/);

  await page.getByLabel('Company', { exact: true }).fill(input.company);
  await page.getByLabel('Role', { exact: true }).fill(input.role);
  if (input.portal) {
    await page.getByLabel('Portal', { exact: true }).selectOption({ label: input.portal });
  }
  if (input.url) {
    await page.getByLabel('Job URL', { exact: true }).fill(input.url);
  }
  if (input.stack) {
    await page.getByLabel('Stack', { exact: true }).fill(input.stack);
  }
  if (input.salary) {
    await page.getByLabel('Salary', { exact: true }).fill(input.salary);
  }
  if (input.appliedAt) {
    await page.getByLabel('Applied date', { exact: true }).fill(input.appliedAt);
  }
  if (input.status) {
    await page.getByLabel('Status', { exact: true }).selectOption({ label: input.status });
  }
  if (input.resumeName) {
    await page.getByLabel('Resume version', { exact: true }).selectOption({ label: input.resumeName });
  }
  if (input.notes) {
    await page.getByLabel('Notes', { exact: true }).fill(input.notes);
  }

  await page.getByRole('button', { name: 'Add application' }).click();
  await expect(page).toHaveURL(/\/app\/pipeline$/);
}

/** The <article> card that contains the given company name. */
/** Primary navigation link (exact accessible name, scoped to the nav landmark). */
export function navLink(page: Page, name: 'Dashboard' | 'Pipeline' | 'Resumes'): Locator {
  return page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name, exact: true });
}

/** Clicks the visible Sign out button and waits for the login page. */
export async function signOut(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Sign out' }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/login/);
}

export function cardForCompany(page: Page, company: string): Locator {
  return page.locator('article[data-application-id]').filter({ hasText: company });
}

/**
 * Drags a Kanban card onto a column using explicit mouse steps, which is what
 * Chromium needs to start a native HTML5 drag.
 */
export async function dragCardToColumn(page: Page, card: Locator, column: Locator): Promise<void> {
  await card.scrollIntoViewIfNeeded();
  const cardBox = await card.boundingBox();
  const columnBox = await column.boundingBox();
  if (!cardBox || !columnBox) throw new Error('Could not measure the card or the column.');

  const startX = cardBox.x + cardBox.width / 2;
  const startY = cardBox.y + 24;
  const endX = columnBox.x + columnBox.width / 2;
  const endY = columnBox.y + Math.min(80, columnBox.height / 2);

  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 8, startY + 8, { steps: 4 });
  await page.mouse.move(endX, endY, { steps: 12 });
  await page.mouse.move(endX, endY + 4, { steps: 3 });
  await page.mouse.up();
}
