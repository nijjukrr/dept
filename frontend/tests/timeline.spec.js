import { test, expect } from '@playwright/test';

test('staff reviews the scanned assessment schedule before students see it', async ({page})=>{
  test.skip(!process.env.TIMETABLE_PDF, 'Requires a local assessment schedule fixture');
  page.on('pageerror',error=>console.log(error.message.slice(0,160)));
  page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,180))});
  await page.goto('/login');
  await page.getByRole('button',{name:process.env.TEST_HOD ? 'HOD demo' : 'Advisor demo'}).click();
  await page.locator('a[href="/timeline"]:visible').first().click();
  await page.getByLabel('Schedule PDF').setInputFiles(process.env.TIMETABLE_PDF);
  await expect(page.getByText('Review milestones')).toBeVisible({timeout:110000});
  const rows = await page.locator('.semester-row').evaluateAll(rows=>rows.map(r=>[...r.querySelectorAll('input')].map(i=>i.value)));
  await expect(page.getByLabel('Semester title')).toHaveValue(/IV.*VI/);
  await expect(page.locator('.semester-sheet')).toHaveCount(0);
  expect(rows).toEqual([
    ['Classes begin','2026-12-16',''],['CIA I','2027-02-08',''],['CIA II','2027-04-05',''],
    ['Supplementary CIA','2027-04-15',''],['Last working day','2027-04-21',''],
    ['Practical and project exams','2027-04-22','2027-04-28'],['Theory exams begin','2027-04-29','']
  ]);
  await page.getByRole('button',{name:'Publish timeline'}).click();
  await expect(page.getByText('Timeline published.')).toBeVisible();
  await page.getByRole('button',{name:'Logout'}).click();
  await page.getByRole('button',{name:'Student demo'}).click();
  await page.locator('.master-action-card[href="/timeline"]').click();
  await expect(page.locator('input[type=file]')).toHaveCount(0);
  await expect(page.getByText('Supplementary CIA',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Logout'}).click();
  await page.getByRole('button',{name:'HOD demo'}).click();
  await page.locator('a[href="/timeline"]:visible').first().click();
  await expect(page.getByLabel('Schedule PDF')).toBeEnabled();
});
