import { test, expect } from '@playwright/test';
test.use({ actionTimeout: 10000 });
test('source review, editable history, reminders, batch comparison and manual outcomes', async ({
  page,
}) => {
  const btn = (name) => page.getByRole('button', { name, exact: true }).first();
  const link = (name) => page.getByRole('link', { name, exact: true }).first();
  await page.goto('/login');
  await btn('Student demo').click();
  await link('Career tracker').click();
  await expect(page.getByRole('heading', { name: 'Personal Career Assistant' })).toBeVisible();
  await link('Resumes').click();
  for (const version of ['Data portfolio', 'Web portfolio']) {
    await btn('Use ' + version).click();
    await page.getByLabel('Target role').fill('Engineer');
    await btn('Upload version').click();
    await expect(page.getByText(version + '.txt ·', { exact: false })).toBeVisible();
  }
  await btn('Preview text').click();
  await expect(page.locator('.cr-preview')).toContainText('JavaScript');
  await btn('Smart Job Import').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await btn('WhatsApp').click();
  await expect(page.getByLabel('Posting source')).toHaveValue('WhatsApp');
  const original =
    'Company: Sample Firm\nRole: Junior Analyst\nSkills: SQL, Python\nResponsibilities: Build reports\nWork mode: Hybrid\nSoft skills: Communication';
  await page.getByLabel('Job posting or link').fill(original);
  await btn('Fill job details').click();
  await expect(page.getByRole('textbox', { name: 'Location', exact: true })).toHaveAttribute(
    'placeholder',
    'Not detected',
  );
  await page.getByText(/Role, process & contact/).click();
  await expect(page.getByRole('textbox', { name: 'Work mode', exact: true })).toHaveValue('Hybrid');
  await page.getByLabel('Job title *').fill('Data Analyst');
  await page.getByRole('checkbox', { name: /reviewed/ }).check();
  await btn('Save application').click();
  await expect(page.getByText('Application progress')).toBeVisible();
  await page.getByLabel('Practice missing skills').fill('2035-04-05');
  await btn('Save reminders').click();
  await expect(page.getByText('Personal reminders saved.')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Practice missing skills')).toHaveValue('2035-04-05');
  await page.getByText(/Original posting/).click();
  await expect(page.locator('.cr-origin pre')).toContainText('Junior Analyst');
  await link('Edit & compare').click();
  await page.getByLabel('Job title *').fill('Reporting Analyst');
  await btn('Save application').click();
  await expect(page.getByText(/Application edited/)).toBeVisible();
  await link('Dashboard').click();
  await expect(page.getByText(/Practice missing skills · Sample Firm/)).toBeVisible();
  await link('Add application').click();
  await btn('Fill sample job').click();
  await btn('Save application').click();
  await expect(page.getByText('Application progress')).toBeVisible();
  await link('Compare resumes').click();
  await page.getByRole('checkbox', { name: /Web portfolio/ }).check();
  await btn('Evaluate selection').click();
  await expect(page.getByText(/2 of 2 jobs/)).toBeVisible();
  await expect(page.getByRole('region', { name: 'Comparison results' }).locator('tbody tr')).toHaveCount(
    4,
  );
  await link('Analytics').click();
  await expect(page.getByText('Changes in relevance')).toBeVisible();
  await link('Applications').click();
  await link('Sample Firm · Reporting Analyst').click();
  await page.getByRole('combobox', { name: 'Status', exact: true }).selectOption('Offer');
  page.once('dialog', (d) => d.dismiss());
  await btn('Update status').click();
  await expect(page.locator('.cr-history li')).toHaveCount(1);
  page.once('dialog', (d) => d.accept());
  await btn('Update status').click();
  await expect(page.locator('.cr-history')).toContainText('Offer');
});
