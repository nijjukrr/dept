import { test, expect } from '@playwright/test';
test.use({ actionTimeout: 12000 });

test('career tracker compares versions, saves history and denies staff access', async ({ page }) => {
  const button = (name) => page.getByRole('button', { name, exact: true }).first();
  const link = (name) => page.getByRole('link', { name, exact: true }).first();
  const traffic = [];
  page.on('request', (r) => {
    if (r.url().includes('/api/career')) traffic.push(r.url());
  });
  await page.goto('/login');
  await button('Student demo').click();
  await link('Career tracker').click();
  await expect(page.getByRole('heading', { name: 'Career Application Tracker' })).toBeVisible();
  await link('Resumes').click();
  for (const name of ['Data portfolio', 'Web portfolio']) {
    await button('Use ' + name).click();
    await button('Upload version').click();
    await expect(page.getByText(name + '.txt ·', { exact: false })).toBeVisible();
  }
  const ready = page.waitForEvent('download');
  await button('Download').click();
  expect((await ready).suggestedFilename()).toBe('Web portfolio.txt');
  await link('Add application').click();
  await button('Fill sample job').click();
  await page.getByLabel('Private notes').fill('Student only memo');
  await page.getByLabel('Compare against').selectOption({ label: 'Web portfolio' });
  await button('Analyze match').click();
  await expect(page.getByText(/Relevance improved/)).toBeVisible();
  await expect(page.getByText('Internal resume compatibility estimate', { exact: true })).toHaveCount(2);
  await button('Save with Web portfolio').click();
  await expect(page.getByText('Application progress')).toBeVisible();
  await expect(page.locator('.cr-score')).not.toHaveText('0%');
  await page.getByRole('combobox', { name: 'Status', exact: true }).selectOption('Applied');
  await button('Update status').click();
  await expect(page.locator('.cr-history li')).toHaveCount(2);
  await page.getByLabel('Round *', { exact: true }).fill('Technical');
  await page.getByLabel('Interview date').fill('2030-04-01');
  await page.getByLabel('Interview type').fill('Video');
  await page.getByLabel('Feedback').fill('Private feedback');
  await button('Add round').click();
  await expect(button('Edit round')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Technical · 1 Apr 2030')).toBeVisible();
  await link('Dashboard').click();
  await expect(page.locator('.cr-metrics div').filter({ hasText: 'Interviews' })).toHaveText(
    'Interviews1',
  );
  await link('Applications').click();
  await expect(link('Example Studio · Frontend intern')).toBeVisible();
  for (const role of ['Advisor', 'HOD']) {
    await button('Logout').click();
    await button(role + ' demo').click();
    await expect(link('Placement analytics')).toHaveCount(0);
    await page.goto('/career');
    await expect(page.getByText('Private student workspace')).toBeVisible();
    await expect(page.locator('.career')).not.toContainText('Example Studio');
    await expect(page.locator('.career')).not.toContainText(
      /Private feedback|Student only memo|Data portfolio/,
    );
    await expect(page.locator('.career input')).toHaveCount(0);
  }
  expect(traffic).toEqual([]);
});

test('career tracker accessible upload errors, keyboard and responsive layout', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 820 });
  await page.goto('/login');
  await page.getByRole('button', { name: 'Student demo' }).click();
  await expect(page.locator('.lp-hero')).toBeVisible();
  await page.goto('/career?view=resumes');
  const version = page.getByLabel('Version name');
  await version.fill('Sample');
  await page.keyboard.press('Tab');
  const input = page.getByLabel('Resume file');
  await expect(input).toBeFocused();
  await input.setInputFiles({
    name: 'bad.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('not a pdf'),
  });
  await page.getByRole('button', { name: 'Upload version' }).click();
  await expect(page.getByRole('alert')).toContainText('PDF');
  for (const view of ['resumes', 'new', 'overview', 'gaps', 'evaluate', 'analytics']) {
    await page.goto('/career?view=' + view);
    await expect(page.locator('.cr-body')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThan(2);
  }
});
