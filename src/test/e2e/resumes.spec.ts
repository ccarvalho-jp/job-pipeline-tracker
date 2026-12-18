import { expect, test } from '@playwright/test';

import { navLink, registerAndLogin, samplePdfBuffer } from './helpers';

test.describe('resume versions', () => {
  test('upload, link, download and delete a resume version', async ({ page }) => {
    await registerAndLogin(page, 'Resume Tester');
    await navLink(page, 'Resumes').click();
    await expect(page).toHaveURL(/\/app\/resumes$/);
    await expect(page.getByText('No resume versions yet. Upload your first PDF above.')).toBeVisible();

    await page.getByLabel('Version name', { exact: true }).fill('Backend - v1');
    await page
      .getByLabel('PDF file', { exact: true })
      .setInputFiles({
        name: 'backend-v1.pdf',
        mimeType: 'application/pdf',
        buffer: samplePdfBuffer('Backend v1'),
      });
    await page.getByRole('button', { name: 'Upload PDF' }).click();

    const item = page.getByTestId('resume-item').filter({ hasText: 'Backend - v1' });
    await expect(item).toBeVisible();
    await expect(item).toContainText('Not linked to any application yet');

    const href = await item.getByRole('link', { name: 'Download PDF' }).getAttribute('href');
    expect(href).toContain('/api/resumes/');
    const download = await page.request.get(href as string);
    expect(download.status()).toBe(200);
    expect(download.headers()['content-type']).toContain('application/pdf');
    expect((await download.body()).subarray(0, 5).toString('latin1')).toBe('%PDF-');

    // Non-PDF files are rejected before/at the server.
    await page.getByLabel('Version name', { exact: true }).fill('Bad file');
    await page
      .getByLabel('PDF file', { exact: true })
      .setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('not a pdf') });
    await page.getByRole('button', { name: 'Upload PDF' }).click();
    await expect(page.getByText('Only PDF files are accepted.')).toBeVisible();

    // Create an application that uses the version.
    await page.goto('/app/applications/new');
    await page.getByLabel('Company', { exact: true }).fill('Aurora Health');
    await page.getByLabel('Role', { exact: true }).fill('Data Engineer');
    await page.getByLabel('Resume version', { exact: true }).selectOption({ label: 'Backend - v1' });
    await page.getByRole('button', { name: 'Add application' }).click();
    await expect(page).toHaveURL(/\/app\/pipeline$/);

    await page.getByRole('link', { name: 'Aurora Health' }).click();
    await expect(page.getByTestId('linked-resume')).toContainText('Backend - v1');

    await navLink(page, 'Resumes').click();
    await expect(
      page.getByTestId('resume-item').filter({ hasText: 'Backend - v1' }),
    ).toContainText('Used in 1 application');

    await page
      .getByTestId('resume-item')
      .filter({ hasText: 'Backend - v1' })
      .getByRole('button', { name: 'Delete' })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Delete this resume version?' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Delete resume' }).click();
    await expect(page.getByTestId('resume-item').filter({ hasText: 'Backend - v1' })).toHaveCount(0);

    await page.goto('/app/pipeline');
    await page.getByRole('link', { name: 'Aurora Health' }).click();
    await expect(page.getByText('No resume linked yet. Pick one in Details above.')).toBeVisible();
  });
});