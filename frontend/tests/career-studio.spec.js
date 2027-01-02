import { test, expect } from '@playwright/test';
import { zipSync, strToU8 } from 'fflate';

test('private master, ten templates, tailored draft, approval, readable PDF and manual board', async ({
  page,
}, info) => {
  test.setTimeout(480000);
  page.setDefaultTimeout(20000);
  const real = process.env.CAREER_LOCAL_AI === '1';
  const batches = [];
  const errors = [];
  page.on('pageerror', (e) => {
    console.log(e.message);
    errors.push(e.message);
  });
  page.on('dialog', (d) => d.accept());
  if (!real)
    await page.route('http://127.0.0.1:11434/**', (route) => {
      if (route.request().url().endsWith('tags'))
        return route.fulfill({ json: { models: [{ name: 'qwen3-vl:2b' }] } });
      if (!route.request().postDataJSON().format)
        return route.fulfill({
          json: { response: 'Discuss the dashboard and its testing. How did you validate accessibility?' },
        });
      const { format, prompt } = route.request().postDataJSON();
      if (format.properties.line0)
        batches.push({ size: Object.keys(format.properties).length, prompt });
      const fake = Object.fromEntries(
        Object.keys(route.request().postDataJSON().format.properties).map((k) => [
          k,
          k === 'line0'
            ? 'Built a React testing dashboard for a class project.'
            : k === 'line1'
              ? 'Managed 99 employees.'
              : 'I am interested in the React project.',
        ]),
      );
      return route.fulfill({ json: { response: JSON.stringify(fake) } });
    });
  const btn = (name) => page.getByRole('button', { name, exact: true }).first();
  const link = (name) => page.getByRole('link', { name, exact: true }).first();
  const alert = page.locator('.rm-workspace [role="alert"]');
  const ready = async () => {
    await expect(page.locator('.rm-workspace fieldset[disabled]')).toHaveCount(0, { timeout: 245000 });
    expect(await alert.allTextContents()).toEqual([]);
  };
  await page.goto('/login');
  await btn('Student demo').click();
  await link('Career tracker').click();
  await link('Resumes').click();
  const lines = [
    'Ari Aster',
    'ari@example.test',
    'Summary',
    'I was responsible for building a React testing dashboard for a class project.',
    'Skills',
    'JavaScript, React, HTML, CSS, TypeScript',
    'Projects',
    'Dashboard | Class project | 2025',
    'I was responsible for testing responsive components with JavaScript.',
    ...(real ? [] : Array.from({ length: 6 }, (_, index) => 'Tested dashboard interaction ' + (index + 1) + ' in a browser.')),
    'Education',
    'Example College | Computer Science | 2026',
  ];
  const xml =
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
    lines.map((l) => '<w:p><w:r><w:t>' + l + '</w:t></w:r></w:p>').join('') +
    '</w:body></w:document>';
  await page.getByLabel('Version name').fill('Fictional master');
  await page.getByLabel('Resume file').setInputFiles({
    name: 'example.docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    buffer: Buffer.from(zipSync({ 'word/document.xml': strToU8(xml) })),
  });
  await btn('Upload version').click();
  await expect(page.getByText(/example.docx ·/)).toBeVisible();
  await link('Add application').click();
  await btn('Fill sample job').click();
  await btn('Save application').click();
  await link('Tailor resume').click();
  await expect(page.getByLabel('Summary content')).toHaveValue(lines[3]);
  await btn('Design').click();
  const templates = page.getByRole('combobox', { name: 'Template', exact: true });
  await expect(templates.locator('option')).toHaveCount(10);
  for (const opt of await templates.locator('option').evaluateAll((nodes) => nodes.map((n) => n.value))) {
    await templates.selectOption(opt);
    await expect(page.locator('.rm-measure')).toContainText(/ari aster/i, { timeout: 3500 });
  }
  await templates.selectOption('modern');
  await page.getByText(/Writing settings ·/).click();
  await btn('Check connection').click();
  await ready();
  if (!real) await page.getByLabel('Tailoring preferences').fill('Prefer short sentences.');
  await btn('Save settings').click();
  await ready();
  await btn('Tailor from master').click();
  await ready();
  await expect(page.locator('.rm-block ins').first()).toBeVisible();
  if (!real) {
    expect(batches.map((batch) => batch.size)).toEqual([7, 1]);
    for (const batch of batches) expect(batch.prompt).toContain('Prefer short sentences.');
    await expect(btn('Accept')).toBeEnabled();
    await expect(page.getByText(/Verify against source .*changed number/).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Accept', exact: true }).nth(1)).toBeDisabled();
  }
  for (const b of await page.getByRole('button', { name: 'Accept', exact: true }).all())
    if (await b.isEnabled()) {
      await b.click();
      break;
    }
  while (await btn('Reject').count()) await btn('Reject').click();
  await btn('Letter').click();
  await btn('Generate cover letter').click();
  await ready();
  await expect(page.getByLabel('Cover letter', { exact: true })).not.toHaveValue('');
  if (await page.getByText(/claims need evidence/).count()) {
    await expect(btn('Approve draft')).toBeDisabled();
    await page
      .getByLabel('Cover letter', { exact: true })
      .fill(
        'Dear hiring team,\n\nI am applying for the Frontend intern role at Example Studio. I built a React testing dashboard for a class project.\n\nAri Aster',
      );
  }
  await btn('Interview').click();
  await btn('Prepare interview').click();
  await ready();
  await expect(page.getByLabel('Practice notes')).not.toHaveValue('');
  await btn('Edit').click();
  const summary = page.getByLabel('Summary content');
  await summary.fill(
    Array.from({ length: 85 }, (_, i) => 'Testing a page break on line ' + i + '.').join('\n'),
  );
  await expect(page.getByText(/A4 · [2-9] pages/)).toBeVisible();
  await summary.fill('Built a React dashboard for a fictional class project.');
  await btn('Save draft').click();
  await ready();
  await page.reload();
  await expect(summary).toHaveValue('Built a React dashboard for a fictional class project.');
  await btn('ATS').click();
  await page.getByText('Highlight shared terms').click();
  await expect(page.locator('.rm-workspace mark').first()).toBeVisible();
  await page.getByText('Highlight shared terms').click();
  await btn('Check PDF readability').click();
  await ready();
  await expect(page.getByText(/% of words recovered/)).toBeVisible();
  await page.getByText('Extracted reading order').click();
  await expect(page.locator('.rm-workspace pre').first()).toContainText('React dashboard');
  await btn('Approve draft').click();
  await ready();
  const download = page.waitForEvent('download');
  await btn('Download resume PDF').click();
  await ready();
  const file = await download;
  expect(file.suggestedFilename()).toBe('optimized-resume.pdf');
  await file.saveAs(info.outputPath('optimized-resume.pdf'));
  await page.getByLabel('New version name').fill('Approved web');
  await btn('Save as version').click();
  await expect(page.getByText(/Optimized PDF saved/)).toBeVisible();
  await btn('Letter').click();
  const letter = page.waitForEvent('download');
  await btn('Download letter PDF').click();
  await ready();
  expect((await letter).suggestedFilename()).toBe('cover-letter.pdf');
  await btn('ATS').click();
  await page.setViewportSize({ width: 1600, height: 1080 });
  await page.locator('.rm-layout').evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await page.evaluate(() => window.scrollBy(0, -90));
  await page.screenshot({ path: info.outputPath('studio.png') });
  await link('Board').click();
  const stage = page.locator('.rm-board select').first();
  await stage.selectOption('Preparing');
  await expect(page.getByText('Application moved to Preparing.')).toBeVisible();
  if (!real) {
    await link('Add application').click();
    await btn('Fill sample job').click();
    await page.getByLabel('Job title *').fill('React Designer');
    await btn('Save application').click();
    await link('Tailor resume').click();
    await page.getByText(/Tailor for multiple jobs/).click();
    await page.getByRole('checkbox', { name: /React Designer/ }).check();
    await btn('Start queue').click();
    await ready();
    await expect(page.getByText(/Example Studio \(ready\)/)).toBeVisible();
    await page.reload();
    await expect(page.locator('.rm-block ins').first()).toBeVisible();
  }
  await link('Resumes').click();
  await expect(page.getByText(/optimized.pdf ·/)).toBeVisible();
  await page.getByRole('button', { name: 'Preview text' }).last().click();
  await expect(page.locator('.cr-preview')).toContainText(lines[3]);
  expect(errors).toEqual([]);
});
