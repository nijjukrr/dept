import { test, expect } from '@playwright/test';

test.skip(!process.env.MATCHER_DESKTOP, 'Requires the local private desktop launcher.');
test('portal copy, authenticated editor, PDF round trip and logout', async ({ page, request }) => {
  test.setTimeout(300000);
  page.on('pageerror', (e) => console.log('Page error', e.message));
  const button = (name) => page.getByRole('button', { name, exact: true }).first();
  const link = (name) => page.getByRole('link', { name, exact: true }).first();
  await page.goto('/login');
  await button('Student demo').click();
  await link('Career tracker').click();
  await link('Resumes').click();
  await button('Use Web portfolio').click();
  await button('Upload version').click();
  await expect(page.getByText('Resume version added.')).toBeVisible();
  await link('Add application').click();
  await button('Fill sample job').click();
  await button('Save application').click();
  await expect(link('Tailor resume')).toBeVisible();
  await link('Resume Matcher').click();
  await page.getByLabel('Saved job for background tailoring').selectOption({ index: 1 });
  await expect(button('Queue saved job')).toBeEnabled();
  await button('Edit a private copy').click();
  const frame = page.frameLocator('iframe[title="Private Resume Matcher"]');
  await expect(frame.locator('body')).toContainText(/Ari Aster|Web portfolio/i, {
    timeout: 125000,
  });
  const editor = page.frames().find((f) => f.url().includes('/builder?'));
  const url = new URL(editor.url());
  const api = url.origin + '/api/v1';
  const id = url.searchParams.get('id');
  expect(id).toBeTruthy();
  expect((await request.get(api + '/resumes/list?include_master=true')).status()).toBe(403);
  const signed = page.context().request;
  const read = await signed.get(api + '/resumes?resume_id=' + id);
  expect(await read.text()).toContain('ari@example.test');
  const blocked = await signed.put(api + '/config/llm-api-key', {
    headers: { Origin: url.origin },
    data: { provider: 'openai', model: 'test' },
  });
  expect(blocked.status()).toBe(403);
  const wrongSession = await request.post('/__matcher/list', {
    data: {},
    headers: { Origin: new URL(page.url()).origin, 'X-Inceptron': 'matcher' },
  });
  expect(wrongSession.status()).toBe(403);
  await page.getByText('Save a finished PDF back to INCEPTRON').click();
  await button('Refresh editor documents').click();
  await page.getByLabel('New portal version').fill('Matcher export');
  await button('Import PDF as version').click();
  await expect(page.getByText('Saved a separate PDF version in Resumes.')).toBeVisible({
    timeout: 90000,
  });
  await link('Resumes').click();
  await expect(page.getByText('Matcher export', { exact: true }).first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Web portfolio Default' })).toBeVisible();
  await link('Resume Matcher').click();
  await button('Settings').click();
  await expect(frame.locator('body')).toContainText(/Provider|Model/i);
  await button('Logout').click();
  await expect
    .poll(async () => {
      try {
        return (await signed.get(api + '/health')).ok();
      } catch {
        return false;
      }
    })
    .toBe(false);
});
