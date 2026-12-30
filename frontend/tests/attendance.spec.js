import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test.use({ viewport: { width: 1440, height: 1020 }, actionTimeout: 12000 });
const btn = (page, name) => page.getByRole('button', { name, exact: true }).first();
async function login(page, role) {
  if (page.url() === 'about:blank') {
    await page.clock.setFixedTime(new Date('2027-01-18T04:00:00Z'));
    await page.goto('/login');
  } else await btn(page, 'Logout').click();
  await btn(page, role + ' demo').click();
  await expect(page.locator('.lp-hero')).toBeVisible();
}
const open = (page) => page.locator('.lp-ctas a[href="/attendance"]').click();
async function download(page, label) {
  const ready = page.waitForEvent('download', { timeout: 15000 });
  await btn(page, label).click();
  const file = await ready;
  expect(await file.failure()).toBeNull();
  return readFile(await file.path());
}

async function pdfText(bytes) {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = getDocument({ data: new Uint8Array(bytes), useSystemFonts: true });
  try {
    const doc = await task.promise;
    const pages = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const content = await (await doc.getPage(i)).getTextContent();
      pages.push(content.items.map(item => item.str).join(' '));
    }
    return pages.join(' ');
  } finally {
    await task.destroy();
  }
}

test('approved team OD credits both members and matches the student letter and HOD downloads', async ({ page }) => {
  const failures = [];
  page.on('pageerror', error => failures.push(error.message));
  page.on('request', req => {
    if (new URL(req.url()).pathname.startsWith('/api/')) failures.push(new URL(req.url()).pathname);
  });
  const click = name => btn(page, name).click();
  async function notification(title) {
    await click('Notifications');
    await page.getByText(title, { exact: true }).first().click();
  }
  await login(page, 'Student');
  await page.locator('.lp-ctas a[href="/od"]').click();
  await page.getByPlaceholder('Search students by name or roll no...').fill('DEMO002');
  await click('+ Add');
  await page.getByPlaceholder('e.g. Smart India Hackathon Finals').fill('Campus Tech Forum');
  await page.getByPlaceholder('e.g. PSG Tech').fill('Example Institute');
  await page.getByPlaceholder('e.g. Coimbatore').fill('Auditorium');
  for (const field of await page.locator('input[type=date]').all()) await field.fill('2027-01-19');
  await click('Use sample invitation');
  await page.getByText('Send OD Request to Teacher').click();
  await expect(page.getByText('Pending advisor', { exact: true })).toBeVisible();

  await login(page, 'Advisor');
  await notification('New OD request');
  const proof = await download(page, 'Download proof');
  expect(proof.subarray(0, 5).toString()).toBe('%PDF-');
  await click('Approve and forward');
  await expect(page.getByText('Pending HOD', { exact: true })).toBeVisible();
  await login(page, 'HOD');
  await notification('OD ready for review');
  expect((await download(page, 'Download proof')).equals(proof)).toBe(true);
  await click('Approve');
  const approved = (await download(page, 'Download approved OD attendance report')).toString();
  expect(approved.split('\r\n')).toHaveLength(3);
  await login(page, 'Student');
  await notification('OD · Approved');
  const letter = await pdfText(await download(page, 'Download OD letter (PDF)'));
  for (const text of ['DEMO001', 'DEMO002', 'Campus Tech Forum', '2027-01-19']) {
    expect(approved).toContain(text);
    expect(letter).toContain(text);
  }

  await page.clock.setFixedTime(new Date('2027-01-19T04:00:00Z'));
  await login(page, 'Advisor');
  await open(page);
  for (const name of ['Ari Aster', 'Ari Brook']) {
    await expect(page.getByLabel('Select ' + name)).toBeDisabled();
    await expect(page.locator('.att-row').filter({ hasText: name })).toContainText('Approved OD');
  }
  await page.getByLabel('Select Ari Cloud').check();
  await click('Mark as Absent (1)');
  await click('Mark remaining present');
  await expect(page.locator('.att-metrics strong')).toHaveText(['22', '1', '2']);
  await click('Review attendance');
  await click('Confirm submission');
  await expect(page.getByText('Attendance submitted.')).toBeVisible();
  await login(page, 'Student');
  await open(page);
  await expect(page.locator('.att-ring')).toHaveText('100%');
  await expect(page.locator('.att-duo .att-metrics strong')).toHaveText(['0', '0', '1', '13 left']);
  await click('Notifications');
  await expect(page.getByText('Marked absent', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button').filter({hasText: 'OD · Approved'}).first()).toContainText('Seen');
  await click('Notifications');

  await login(page, 'HOD');
  await open(page);
  await page.getByLabel('Report type').selectOption('Daily');
  await page.getByLabel('File format').selectOption('csv');
  const report = () => download(page, 'Download Attendance Report');
  const rows = (await report()).toString().split('\r\n').slice(7);
  expect(rows).toHaveLength(25);
  expect(rows.filter(row => row.includes('"Approved OD"'))).toHaveLength(2);
  expect(rows.filter(row => row.includes('"Absent"'))).toHaveLength(1);
  expect(rows.filter(row => row.includes('"Present"'))).toHaveLength(22);
  await click('Absent today');
  await expect(page.locator('.att-wide tbody tr')).toHaveCount(1);
  await expect(page.locator('.att-wide tbody tr')).toContainText('DEMO003');
  await expect(page.getByLabel('Report type')).toHaveValue('Daily');
  await expect(page.getByLabel('File format')).toHaveValue('csv');
  expect((await report()).toString().split('\r\n').slice(7)).toEqual([rows[2]]);
  await page.getByLabel('File format').selectOption('pdf');
  const pdf = await pdfText(await report());
  expect(pdf).toContain('DEMO003');
  expect(pdf).not.toContain('DEMO001');
  await page.getByLabel('File format').selectOption('xlsx');
  const { default: Excel } = await import('exceljs');
  const book = new Excel.Workbook();
  await book.xlsx.load(await report());
  const sheet = book.worksheets[0];
  expect(sheet.rowCount).toBe(8);
  expect(sheet.getCell('B8').value).toBe('DEMO003');
  expect(sheet.getCell('H8').value).toBe(1);
  expect(sheet.getCell('M8').value).toBe('Absent');
  expect(failures).toEqual([]);
});
async function shot(page, file) {
  if (process.env.ATT_SHOTS) {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: '../docs/attendance/' + file + '.png', animations: 'disabled' });
  }
}
test('advisor drafts and submits, student reads alert, head reviews correction and exports', async ({
  page,
}) => {
  const failures = [];
  page.on('pageerror', (e) => failures.push(e.message));
  page.on('request', (r) => {
    if (r.url().includes('/api/attendance/')) failures.push(r.url());
  });
  await login(page, 'Advisor');
  await open(page);
  await expect(btn(page, 'Review attendance')).toBeDisabled({ timeout: 10000 });
  await page.getByLabel('Find a student').fill('DEMO001');
  await page.getByLabel('Select Ari Aster').check();
  await page.getByLabel('Find a student').fill('');
  await page.getByLabel('Select Ari Brook').check();
  await btn(page, 'Mark as Absent (2)').click();
  await btn(page, 'Undo').click();
  await page.getByLabel('Select Ari Aster').check();
  await btn(page, 'Mark as Absent (1)').click();
  await page.getByLabel('Reason for Ari Aster').fill('Family event');
  await page.getByLabel('Status for Ari Brook').selectOption('leave');
  await page.getByLabel('Status for Ari Cloud').selectOption('medical');
  await page.getByLabel('Status for Ari Dale').selectOption('medical');
  await btn(page, 'Save draft').click();
  await expect(page.getByText(/Draft saved/)).toBeVisible();
  await btn(page, 'Mark remaining present').click();
  await expect(page.locator('.att-metrics .card span')).toHaveText(['Present', 'Absent', 'OD']);
  await expect(page.locator('.att-metrics .card strong')).toHaveText(['21', '1', '0']);
  await shot(page, 'teacher');
  await btn(page, 'Review attendance').click();
  const counts = { Present: '21', Absent: '1', OD: '0', 'Medical leave': '2', 'Approved leave': '1' };
  for (const [label, value] of Object.entries(counts)) {
    const row = page.locator('dialog .att-line').filter({ hasText: label });
    await expect(row.locator('b')).toHaveText(value);
  }
  await btn(page, 'Confirm submission').click();
  await expect(page.getByText('Attendance submitted.')).toBeVisible();
  await page.getByLabel('Correction reason').fill('Late arrival confirmed');
  await btn(page, 'Request correction').click();
  await expect(page.getByText('Correction requested.')).toBeVisible();
  await login(page, 'Student');
  await btn(page, 'Notifications').click();
  await page.getByText('Marked absent', { exact: true }).first().click();
  await expect(page.locator('.att-ring')).toHaveText('0%');
  const studentCards = page.locator('.att-duo .att-metrics .card');
  await expect(studentCards.locator('span')).toHaveText(['Present', 'Absent', 'OD', 'Leaves allowed']);
  await expect(studentCards.locator('strong')).toHaveText(['0', '1', '0', '12 left']);
  await btn(page, '2027-01-18 Absent').click();
  await expect(page.locator('.att-duo p[aria-live]')).toContainText('Family event');
  await expect(btn(page, 'Save draft')).toHaveCount(0);
  await login(page, 'HOD');
  await open(page);
  await page.getByLabel('Search students').fill('DEMO001');
  await expect(page.locator('.att-wide tbody tr')).toHaveCount(1);
  for (const format of ['csv', 'pdf', 'xlsx']) {
    await page.getByLabel('File format').selectOption(format);
    const promise = page.waitForEvent('download', { timeout: 15000 });
    await btn(page, 'Download Attendance Report').click();
    const file = await promise;
    expect(file.suggestedFilename()).toContain('.' + format);
    expect(await file.failure()).toBeNull();
  }
  await btn(page, 'Open register').click();
  await expect(page.getByText(/Late arrival confirmed/)).toBeVisible();
  await page.getByLabel('Status for Ari Aster').selectOption('present');
  await page.getByLabel('Correction reason').fill('Checked sign in');
  await btn(page, 'Review correction').click();
  await btn(page, 'Confirm correction').click();
  await expect(page.getByText('Correction recorded.')).toBeVisible();
  await login(page, 'Student');
  await open(page);
  await expect(page.locator('.att-ring')).toHaveText('100%');
  await expect(studentCards.locator('strong')).toHaveText(['1', '0', '0', '13 left']);
  expect(failures).toEqual([]);
});

test('semester analytics, extended filter, responsive student calendar and holiday', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('theme', 'light'));
  await login(page, 'HOD');
  await open(page);
  await expect(page.locator('.att-wide tbody tr')).toHaveCount(25);
  await btn(page, 'Policy & calendar').click();
  await page.getByLabel('Calendar date').fill('2027-01-19');
  await page.getByLabel('Note', { exact: true }).fill('Founders Day');
  await btn(page, 'Update calendar').click();
  await expect(page.getByText('Calendar updated')).toBeVisible();
  // Fictional history for threshold displays, chart interaction and responsive screenshots.
  await page.evaluate(() => {
    const key = 'inceptron-attendance-demo-v1',
      store = JSON.parse(sessionStorage.getItem(key));
    for (let i = 0; i < 43; i++) {
      const date = new Date(Date.parse('2027-01-18') - 86400000 * i);
      if ([0, 6].includes(date.getUTCDay())) continue;
      const entries = {};
      for (let k = 1; k <= 25; k++) {
        const id = 'sample-' + k;
        const status =
          k === 1 && i % 5 === 0
            ? 'od'
            : (k === 2 && i % 2 === 0) || (k === 3 && i % 3 === 0) || (i + k) % 13 === 0
              ? 'absent'
              : 'present';
        entries[id] = { id, status };
      }
      store[0].sheets.push({
        day: date.toISOString().slice(0, 10),
        entries,
        section: 'CSE-A',
        author: 'Demo Advisor',
        submitted: true,
        updated: '2027-01-18T04:00:00Z',
        version: 1,
      });
    }
    sessionStorage.setItem(key, JSON.stringify(store));
  });
  await btn(page, 'Analytics').click();
  await expect(page.locator('.att-wide tbody tr')).toHaveCount(25);
  await shot(page, 'hod');
  await btn(page, 'Extended leave').click();
  await expect(page.locator('.att-wide tbody tr').first()).toContainText('Ari Brook');
  await btn(page, 'View details').click();
  await expect(page.locator('dialog .att-ring')).toBeVisible();
  await btn(page, 'Close details').click();
  await login(page, 'Student');
  await open(page);
  await btn(page, '2027-01-19 Non-working').click();
  await expect(page.locator('.att-duo p[aria-live]')).toContainText('Founders Day');
  await btn(page, '2027-01-18 Approved OD').click();
  await shot(page, 'student');
  await page.locator('.att-bars button').first().click();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('past OD in the existing portal flags a late approval and credits it only after HOD review', async ({ page }) => {
  await login(page, 'Advisor');
  await open(page);
  await page.getByLabel('Attendance date').fill('2027-01-11');
  await page.getByLabel('Status for Ari Aster').selectOption('absent');
  await btn(page, 'Mark remaining present').click();
  await btn(page, 'Review attendance').click();
  await btn(page, 'Confirm submission').click();
  await expect(page.getByText('Attendance submitted.')).toBeVisible();
  await login(page, 'HOD');
  await page.locator('nav a[href="/od"]').first().click();
  await btn(page, 'Load past event for follow-up').click();
  await expect(page.getByText('Alert advisor', { exact: true })).toBeVisible();
  await page.goto('/attendance');
  await expect(page.getByText('OD reconciliation needed')).toBeVisible();
  await btn(page, 'Open register').click();
  await expect(page.getByText('Reconcile OD', {exact:true})).toBeVisible();
  await expect(page.getByLabel('Select Ari Aster')).toBeDisabled();
  await page.getByLabel('Correction reason').fill('Confirmed OD approval');
  await btn(page, 'Review correction').click();
  await btn(page, 'Confirm correction').click();
  await expect(page.getByText('Correction recorded.')).toBeVisible();
  await login(page, 'Student');
  await open(page);
  await expect(page.locator('.att-ring')).toHaveText('100%');
  await btn(page, '2027-01-11 Approved OD').click();
  await expect(page.locator('.att-duo p[aria-live]')).toContainText('Approved OD');
});

test('crossing 14 days alerts staff for both students and shows only the signed-in student’s warning', async ({ page }) => {
  await login(page, 'Advisor');
  await open(page);
  await expect(btn(page, 'Save draft')).toBeVisible();
  await page.evaluate(() => {
    const key = 'inceptron-attendance-demo-v1';
    const store = JSON.parse(sessionStorage.getItem(key));
    for (let i = 1; store[0].sheets.length < 13; i++) {
      const d = new Date(Date.parse('2027-01-18') - i * 86400000);
      if ([0, 6].includes(d.getUTCDay())) continue;
      const entries = {};
      for (let j = 1; j <= 25; j++) {
        const id = 'sample-' + j;
        entries[id] = { id, status: j <= 2 ? 'absent' : 'present' };
      }
      store[0].sheets.push({ day: d.toISOString().slice(0, 10), entries, submitted: true, section: 'CSE-A' });
    }
    sessionStorage.setItem(key, JSON.stringify(store));
  });
  await page.reload();
  await page.getByLabel('Select Ari Aster').check();
  await page.getByLabel('Select Ari Brook').check();
  await btn(page, 'Mark as Absent (2)').click();
  await btn(page, 'Mark remaining present').click();
  await btn(page, 'Review attendance').click();
  await btn(page, 'Confirm submission').click();
  await expect(page.getByText('Attendance submitted.')).toBeVisible();
  await btn(page, 'Notifications').click();
  await expect(page.getByText(/Ari Brook .*14 counted absences/)).toBeVisible();
  await btn(page, 'Notifications').click();
  await login(page, 'Student');
  await expect(page.locator('.lp-hero [role=alert]')).toContainText('Limit exceeded');
  await btn(page, 'Notifications').click();
  await expect(page.getByText(/Ari Aster .*14 counted absences/)).toBeVisible();
  await expect(page.getByText(/Ari Brook .*14 counted absences/)).toHaveCount(0);
  await btn(page, 'Notifications').click();
  await login(page, 'HOD');
  await btn(page, 'Notifications').click();
  await expect(page.getByText(/Ari Brook .*14 counted absences/)).toBeVisible();
  await btn(page, 'Notifications').click();
  await open(page);
  await btn(page, 'Limit exceeded').click();
  await expect(page.locator('.att-wide tbody tr')).toHaveCount(2);
});
