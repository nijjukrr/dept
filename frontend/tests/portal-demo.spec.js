import {test,expect} from '@playwright/test';

test('staff publish semester plans and students retain internship access',async({page})=>{
  await page.goto('/login');
  for (const role of ['HOD','Advisor']) {
    await page.getByRole('button',{name:role+' demo'}).click();
    await expect(page.locator('.lp-hero')).toBeVisible();
    await expect(page.locator('a[href="/publish"],a[href^="/updates"],a[href="/teams"]')).toHaveCount(0);
    await expect(page.getByText(/internship/i)).toHaveCount(0);
    await expect(page.getByRole('link',{name:role==='HOD'?'Manage teachers':'Verify achievements',exact:true})).toBeVisible();
    await page.getByRole('link',{name:'Publish semester plan',exact:true}).click();
    await page.getByRole('button',{name:'Use sample schedule'}).click();
    await page.getByLabel('Semester title').fill(role+' schedule');
    await page.getByRole('button',{name:'Publish timeline'}).click();
    await expect(page.getByText('Timeline published.')).toBeVisible();
    await page.getByRole('button',{name:'Logout'}).click();
  }
  await page.getByRole('button',{name:'Student demo'}).click();
  await expect(page.getByRole('link',{name:'Internships',exact:true})).toBeVisible();
  await page.locator('.lp-ctas a[href="/timeline"]').click();
  await expect(page.getByText('HOD schedule')).toBeVisible();
  await expect(page.getByText('Advisor schedule')).toBeVisible();
  await expect(page.getByLabel('Schedule PDF')).toHaveCount(0);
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

test('HOD reviews a student demo profile in the same tab until expiry', async ({page}) => {
  await page.clock.install();
  await page.route('**/public/platform-stats', route => route.fulfill({json:{
    metrics:{easySolved:4,mediumSolved:2,hardSolved:1,totalSolved:7},
    score:{easySolved:4,mediumSolved:2,hardSolved:1,easyPoints:40,mediumPoints:40,hardPoints:30,totalScore:110}
  }}));
  const button = name => page.getByRole('button',{name,exact:true}).first();
  const nav = path => page.locator('nav a[href="/'+path+'"]').first().click();
  await page.goto('/login');
  await button('Student demo').click();
  await nav('platforms');
  await button('Connect LeetCode').click();
  await page.locator('form input').first().fill('demo_handle');
  await button('Connect Account').click();
  await expect(page.getByText('Pending HOD review',{exact:true})).toBeVisible();
  await button('Logout').click();
  await button('HOD demo').click();
  await nav('admin');
  await button('Platform Verification').click();
  const row = page.locator('tr').filter({hasText:'@demo_handle'});
  await expect(row).toContainText('110 pts');
  await expect(row).toContainText('Pending verification');
  await row.getByRole('button',{name:'Verify',exact:true}).click();
  await expect(row).toContainText('Verified');
  await page.reload();
  await row.getByRole('button',{name:'Unverify'}).click();
  await expect(row).toContainText('Pending verification');
  await row.getByRole('button',{name:'Verify',exact:true}).click();
  await expect(row).toContainText('Verified');
  await button('Logout').click();
  await button('Student demo').click();
  await nav('platforms');
  await expect(page.getByText('Verified by HOD',{exact:true})).toBeVisible();
  await button('Logout').click();
  await button('HOD demo').click();
  await nav('admin');
  await button('Platform Verification').click();
  await expect(row).toBeVisible();
  await page.clock.fastForward(301000);
  await expect(row).toHaveCount(0);
});
