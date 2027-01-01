import { test, expect } from '@playwright/test';
import { jsPDF } from 'jspdf';
import sharp from 'sharp';

test.use({ actionTimeout: 12000 });
const button = (page, name) => page.getByRole('button', { name, exact: true }).first();
const link = (page, name) => page.getByRole('link', { name, exact: true }).first();
async function start(page) {
  await page.goto('/login');
  await button(page, 'Student demo').click();
  await link(page, 'Career tracker').click();
  await link(page, 'Add application').click();
}
test('WhatsApp import, matching all versions, reminder and private confirmation', async ({ page }) => {
  const external = [];
  page.on('request', (req) => {
    if (/googleapis.com|accounts.google.com|api\/career/.test(req.url())) external.push(req.url());
  });
  await start(page);
  await link(page, 'Resumes').click();
  for (const name of ['Data portfolio', 'Web portfolio']) {
    await button(page, 'Use ' + name).click();
    await button(page, 'Upload version').click();
    await expect(page.getByText(name + '.txt ·', { exact: false })).toBeVisible();
  }
  await link(page, 'Add application').click();
  await page
    .getByLabel('Job posting or link')
    .fill(
      'Example Studio is hiring Frontend intern\nBuild accessible React dashboards with JavaScript, CSS and TypeScript. Test REST APIs with Playwright.\nSkills: React, TypeScript, CSS\nApply by: 18 April 2035',
    );
  await button(page, 'Fill job details').click();
  await expect(page.getByLabel('Company *')).toHaveValue('Example Studio');
  await expect(page.getByLabel('Application deadline')).toHaveValue('2035-04-18');
  await button(page, 'Find best resume').click();
  await expect(page.getByText('Closest text match').first()).toBeVisible();
  await button(page, 'Choose Web portfolio').click();
  await button(page, 'Save application').click();
  await expect(page.getByRole('alert')).toContainText('confirm');
  await page.getByRole('checkbox', { name: /reviewed/ }).check();
  await button(page, 'Save application').click();
  await expect(page.getByText('Application progress')).toBeVisible();
  await link(page, 'Dashboard').click();
  const download = page.waitForEvent('download');
  await button(page, 'Download reminder for Example Studio Apply by').click();
  expect((await download).suggestedFilename()).toContain('2035-04-18.ics');
  await expect(page.locator('.career')).not.toContainText(/gmail/i);
  await link(page, 'Applications').click();
  await link(page, 'Example Studio · Frontend intern').click();
  await page.getByLabel('Outcome notes').fill('Application receipt');
  await page.getByRole('combobox', { name: 'Status', exact: true }).selectOption('Applied');
  await page.getByLabel('Application date (optional)').fill('2026-05-20');
  await button(page, 'Update status').click();
  await expect(page.locator('.cr-history')).toContainText('Application receipt');
  await expect(page.locator('.cr-history')).toContainText('20 May 2026');
  await page.getByText('See keywords in the posting').click();
  await expect(page.locator('.cr-evidence div mark.cr-hit').first()).toBeVisible();
  await link(page, 'Applications').click();
  await expect(page.getByRole('row').filter({ hasText: 'Web portfolio' })).toContainText('Applied');
  expect(external).toEqual([]);
});
test('screenshot OCR, scanned PDF, text PDF and invalid document', async ({ page }) => {
  await start(page);
  const file = page.getByLabel('Job posting file');
  const text = page.getByLabel('Job posting or link');
  const png = await sharp(
    Buffer.from(
      '<svg width="1000" height="250" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="white"/><g font-size="44" font-family="Arial" fill="black"><text x="50" y="75">Company: Example Studio</text><text x="50" y="150">Role: Software Engineer</text><text x="50" y="215">Skills: Python, React</text></g></svg>',
    ),
  )
    .png()
    .toBuffer();
  await file.setInputFiles({ name: 'posting.png', mimeType: 'image/png', buffer: png });
  await expect(text).toHaveValue(/Software Engineer/);
  await button(page, 'Fill job details').click();
  await expect(page.getByLabel('Job title *')).toHaveValue('Software Engineer');
  await text.fill('');
  const scan = new jsPDF();
  scan.addImage(new Uint8Array(png), 'PNG', 10, 10, 190, 47.5);
  await file.setInputFiles({
    name: 'scan.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from(scan.output('arraybuffer')),
  });
  await expect(text).toHaveValue(/Example Studio/);
  const pdf = new jsPDF();
  pdf.text(
    ['Company: Test Group', 'Job title: Data Scientist', 'Skills: SQL, Python', 'Location: Pune'],
    20,
    20,
  );
  await file.setInputFiles({
    name: 'posting.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from(pdf.output('arraybuffer')),
  });
  await expect(text).toHaveValue(/Data Scientist/);
  await button(page, 'Fill job details').click();
  await expect(page.getByRole('textbox', { name: 'Location', exact: true })).toHaveValue('Pune');
  await expect(page.getByLabel('Job title *')).toHaveValue('Data Scientist');
  await file.setInputFiles({
    name: 'invalid.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('broken'),
  });
  await expect(page.getByText(/Cannot read this file/)).toBeVisible();
});
test('public LinkedIn draft and blocked listing fallback', async ({ page }) => {
  await page.route('**/api/public/job-import', (route) => {
    const data = route.request().postDataJSON();
    expect(Object.keys(data)).toEqual(['id']);
    return data.id === '1234567890'
      ? route.fulfill({
          json: {
            company: 'Example Studio',
            title: 'Designer',
            description: 'Build accessible visual designs for the web.',
          },
        })
      : route.fulfill({ status: 404 });
  });
  await start(page);
  const text = page.getByLabel('Job posting or link');
  await text.fill('https://www.linkedin.com/jobs/view/1234567890/?trk=private');
  await button(page, 'Fill job details').click();
  await expect(page.getByLabel('Company *')).toHaveValue('Example Studio');
  await expect(page.getByLabel('Job link')).toHaveValue('https://www.linkedin.com/jobs/view/1234567890/');
  await text.fill('https://www.linkedin.com/jobs/view/data-engineer-at-acme-1234567891/');
  await button(page, 'Fill job details').click();
  await expect(page.getByText(/LinkedIn did not provide/)).toBeVisible();
  await expect(page.getByLabel('Job title *')).toHaveValue('Data Engineer');
  await expect(page.getByLabel('Job description *')).toHaveValue('');
});
