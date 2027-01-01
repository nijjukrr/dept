import { test, expect } from '@playwright/test';

// Run against a separate test build with a fictional client ID. All Google requests are intercepted.
test('Gmail consent, refresh, confirmation and revoke with mock credentials', async ({ page }) => {
  test.skip(
    process.env.VITE_GOOGLE_CLIENT_ID !== 'career-test.apps.googleusercontent.com',
    'Requires the isolated OAuth test build',
  );
  const user = { id: 'test-student', name: 'Test Student', role: 'student' };
  await page.addInitScript((student) => {
    localStorage.setItem('SIET_user', JSON.stringify(student));
    localStorage.setItem('SIET_token', 'fake-college');
  }, user);
  const app = {
    id: 'sample',
    job: { company: 'Example Studio', title: 'Frontend intern' },
    status: 'Applied',
  };
  let checks = 0;
  const changes = [];
  await page.route(/^https?:\/\/[^/]+\/api\//, (route) => {
    const url = route.request().url();
    if (url.endsWith('/career/list')) return route.fulfill({ json: { applications: [app] } });
    if (url.endsWith('/career/status')) {
      const change = route.request().postDataJSON();
      changes.push(change);
      app.status = change.status;
      return route.fulfill({ json: {} });
    }
    return route.fulfill({ json: url.includes('/users/') ? user : [] });
  });
  await page.route('https://accounts.google.com/**', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: "window.google={accounts:{oauth2:{hasGrantedAllScopes:()=>true,initTokenClient:opts=>({requestAccessToken:()=>{window.requestedScope=opts.scope;opts.callback({access_token:'mock-only-access',expires_in:3600})}}),revoke:(token,cb)=>{window.revoked=true;cb({successful:true})}}}};",
    }),
  );
  await page.route('https://gmail.googleapis.com/**', (route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS')
      return route.fulfill({
        headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization' },
      });
    expect(req.headers().authorization).toBe('Bearer mock-only-access');
    const list = req.url().includes('messages?');
    if (list) checks++;
    return route.fulfill({
      headers: { 'Access-Control-Allow-Origin': '*' },
      json: list
        ? { messages: [{ id: 'm1' }] }
        : {
            id: 'm1',
            internalDate: String(Date.now()),
            payload: {
              headers: [
                { name: 'Subject', value: 'Interview invitation for Frontend intern' },
                { name: 'From', value: 'Example Studio <hr@example.test>' },
              ],
            },
          },
    });
  });
  await page.goto('/career?view=gmail');
  await page.getByText('Load Google sign-in').click();
  await page.getByText('Connect Gmail', { exact: true }).click();
  await expect(page.getByText('Applied → Interview')).toBeVisible();
  expect(await page.evaluate(() => window.requestedScope)).toBe(
    'https://www.googleapis.com/auth/gmail.metadata',
  );
  await page.getByText('Check now').click();
  await expect.poll(() => checks).toBe(2);
  expect(changes).toEqual([]);
  await page.getByText('Confirm Interview').click();
  await expect(page.getByText('Application updated to Interview.')).toBeVisible();
  expect(changes).toEqual([{ app_id: 'sample', status: 'Interview' }]);
  await page.getByText('Disconnect Gmail').click();
  await expect(page.getByText(/Disconnected. Suggestions cleared/)).toBeVisible();
  expect(await page.evaluate(() => window.revoked)).toBe(true);
  expect(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).not.toMatch(
    /mock-only-access|hr@example.test/,
  );
});
