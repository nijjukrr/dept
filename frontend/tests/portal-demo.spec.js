import {test,expect} from '@playwright/test';

test('staff can publish a class event visible on student home',async ({page})=>{
  await page.goto('/login');
  await page.getByRole('button',{name:'HOD demo'}).click();
  await page.locator('nav a[href="/publish"]').first().click();
  await page.getByLabel('Event or notice title').fill('Freshers meet');
  await page.getByLabel('Details').fill('Meet in the auditorium');
  await page.getByRole('button',{name:'Use sample circular'}).click();
  await expect(page.locator('#notice-file')).toHaveValue(/sample-circular.pdf/);
  await page.getByRole('button',{name:'Publish notice'}).click();
  await expect(page.getByText('Published on Home.')).toBeVisible();
  await page.getByRole('button',{name:'Logout'}).click();
  await page.getByRole('button',{name:'Student demo'}).click();
  await expect(page.getByText('Freshers meet')).toBeVisible();
  await expect(page.locator('a[href="/publish"]')).toHaveCount(0);
});

test('temporary achievement and coding profile expire after five minutes',async ({page})=>{
  await page.goto('/login');
  await page.getByRole('button',{name:'Student demo'}).click();
  await expect(page.locator('.lp-hero')).toBeVisible();
  await page.locator('a.user-chip').first().click();
  await page.locator('#add-achievement-btn').click();
  await expect(page.getByText(/Temporary demo account/)).toBeVisible();
  await page.getByPlaceholder('e.g. Smart India Hackathon 2025 Winner').fill('Test certificate');
  await page.getByText('Select position').first().click();
  await page.getByText('Participated',{exact:true}).first().click();
  await page.clock.install();
  await page.locator('#proof-file-input').setInputFiles({name:'demo.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4 sample')});
  await expect(page.getByText('demo.pdf',{exact:false}).first()).toBeVisible();
  await page.getByRole('button',{name:'Add Achievement'}).click();
  await expect(page.getByText('Test certificate',{exact:true}).first()).toBeVisible();
  await page.locator('nav a[href="/platforms"]').first().click();
  await page.getByRole('button',{name:'Connect LeetCode'}).first().click();
  await expect(page.getByText(/Temporary demo account/)).toBeVisible();
  await page.locator('form input').first().fill('https://leetcode.com/u/samplehandle/');
  await page.getByRole('button',{name:'Connect Account'}).click();
  await expect(page.getByText('@samplehandle',{exact:true})).toBeVisible();
  await page.clock.fastForward(301000);
  await expect(page.getByText('@samplehandle',{exact:true})).toHaveCount(0);
  await page.locator('a.user-chip').first().click();
  await expect(page.locator('#add-achievement-btn')).toBeVisible();
  await expect(page.getByText('Test certificate',{exact:true})).toHaveCount(0);
});
