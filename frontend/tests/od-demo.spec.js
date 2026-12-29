import { test, expect } from '@playwright/test';

test('student proof, advisor review, HOD approval, letter and attendance export', async ({page}) => {
  const api=[];
  page.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/api/'))api.push(r.url());});
  await page.goto('/login');
  await expect(page.getByRole('link',{name:'Student demo'})).toBeVisible();
  await expect(page.locator('.auth-07-left-heading')).toHaveCount(0);
  await page.getByRole('link',{name:'Student demo'}).click();
  await expect(page.locator('select option')).toHaveCount(25);
  await page.getByLabel('Event',{exact:true}).fill('Science Forum');
  await page.getByLabel('Host institution').fill('Demo College');
  await page.getByLabel('Venue').fill('Demo Hall');
  const day=new Date(Date.now()+5*86400000).toISOString().slice(0,10);
  await page.getByLabel('First day').fill(day);
  await page.getByLabel('Last day').fill(day);
  const {jsPDF}=await import('jspdf');
  const doc=new jsPDF();doc.text('Fictional invitation',20,20);
  await page.locator('input[type=file]').setInputFiles({name:'invitation.pdf',mimeType:'application/pdf',buffer:Buffer.from(doc.output('arraybuffer'))});
  await page.getByText('Submit to advisor').click();
  await expect(page.getByText('Pending advisor',{exact:true})).toBeVisible();
  await page.getByRole('link',{name:'ADVISOR',exact:true}).click();
  await page.getByText('Approve and forward').click();
  await page.getByRole('link',{name:'HOD',exact:true}).click();
  await page.getByRole('button',{name:'Approve',exact:true}).click();
  for(const [label,ext] of [['Download OD letter (PDF)','.pdf'],['Download approved OD attendance report','.csv']]){
    const pending=page.waitForEvent('download');
    await page.getByText(label,{exact:true}).click();
    expect((await pending).suggestedFilename()).toMatch(new RegExp('\\'+ext+'$'));
  }
  expect(api).toEqual([]);
});

for (const theme of ['light', 'dark']) {
  for (const width of [390, 1280]) {
    test('login layout ' + theme + ' at ' + width, async ({page}) => {
      await page.setViewportSize({width, height: 850});
      await page.addInitScript(mode => localStorage.setItem('theme', mode), theme);
      await page.goto('/login');
      const heading = page.locator('.auth-07-card-title');
      await expect(heading).toBeVisible();
      for (const name of ['Student demo','Advisor demo','HOD demo']) {
        await expect(page.getByRole('link', { name })).toBeVisible();
      }
      const logo = page.locator('.auth-07-mobile-logo:visible, .login-hero-image.active:visible').first();
      const a = await logo.boundingBox();
      const b = await heading.boundingBox();
      expect(a && b && (a.x + a.width <= b.x || a.y + a.height <= b.y || b.x + b.width <= a.x)).toBeTruthy();
    });
  }
}
