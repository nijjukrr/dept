import {test,expect} from '@playwright/test';

test.use({viewport:{width:1440,height:900}, reducedMotion:'no-preference'});

test('home uses role headings and the cube rotates without interaction',async ({page})=>{
  await page.goto('/login');
  for (const [role,heading] of [['Advisor','Teaching touches eternity'],['HOD','Guiding growth. Building leaders.'],['Student','Stay curious. Keep building.']]) {
    await page.getByRole('button',{name:role+' demo'}).click();
    await expect(page.locator('.lp-h1')).toHaveText(heading);
    if (role !== 'Student') await page.getByRole('button',{name:'Logout'}).click();
  }
  await expect(page.locator('.master-action-section')).toHaveCount(0);
  for (const path of ['od','timeline','leaderboard','platforms']) {
    await expect(page.locator('nav a[href="/'+path+'"]').first()).toBeVisible();
  }
  const cube = page.locator('.hero-360-canvas');
  await expect(cube).toHaveCSS('opacity','1');
  await expect(cube).not.toHaveCSS('mask-image','none');
  const frame = () => cube.evaluate(c=>c.toDataURL().length);
  const first = await frame();
  await expect.poll(frame).not.toBe(first);
  await page.locator('.lp-ctas a[href="/timeline"]').click();
  await expect(page.getByText('Sample schedule')).toBeVisible();
  await expect(page.locator('.semester-sheet li.current')).toHaveCount(1);
  await page.locator('a.user-chip').first().click();
  await expect(page.locator('#add-achievement-btn')).toBeVisible();
  await expect(page.getByText(/Bronze Tier/i)).toHaveCount(0);
});

test('public demo counts display without issuing college points', async ({page})=>{
  await page.route('**/public/platform-stats',route=>route.fulfill({json:{metrics:{
    easySolved:46,mediumSolved:37,hardSolved:4,totalSolved:87
  }}}));
  await page.goto('/login');
  await page.getByRole('button',{name:'Student demo'}).click();
  await page.locator('nav a[href="/platforms"]').first().click();
  await page.getByRole('button',{name:'Connect LeetCode'}).first().click();
  await page.locator('form input').first().fill('samplehandle');
  await page.getByRole('button',{name:'Connect Account'}).click();
  await expect(page.getByText('87 solved',{exact:true})).toBeVisible();
  await expect(page.getByText('Score contribution',{exact:true})).toHaveCount(0);
});
