import { test, expect } from '@playwright/test';

for (const team of [false,true]) test((team ? 'team' : 'individual') + ' student proof, advisor review, HOD approval, letter and attendance export', async ({page}) => {
  const api=[];
  page.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/api/'))api.push(r.url());});
  await page.goto('/login');
  await expect(page.getByRole('button',{name:'Student demo'})).toBeVisible();
  await expect(page.locator('.auth-07-left-heading')).toHaveCount(0);
  await page.getByRole('button',{name:'Student demo'}).click();
  await expect(page).toHaveURL(/\/$/);
  await page.locator('a[href="/od"]:visible').first().click();
  await page.getByPlaceholder('Search students by name or roll no...').fill('DEMO');
  await expect(page.getByText(/DEMO025/).first()).toBeVisible();
  if (team) await page.getByRole('button',{name:'+ Add',exact:true}).first().click();
  await page.getByPlaceholder('e.g. Smart India Hackathon Finals').fill('Science Forum');
  await page.getByPlaceholder('e.g. PSG Tech').fill('Demo College');
  await page.getByPlaceholder('e.g. Coimbatore').fill('Demo Hall');
  const day=new Date(Date.now()+5*86400000).toISOString().slice(0,10);
  await page.locator('input[type=date]').first().fill(day);
  await page.locator('input[type=date]').last().fill(day);
  const {jsPDF}=await import('jspdf');
  const doc=new jsPDF();doc.text('Fictional invitation',20,20);
  if (team) {
    await page.locator('input[type=date]').last().fill(new Date(Date.parse(day)+8*86400000).toISOString().slice(0,10));
    await expect(page.getByRole('alert')).toContainText('seven days maximum');
    await page.locator('input[type=date]').last().fill(day);
    await page.locator('input[type=file]').setInputFiles({name:'original.pdf',mimeType:'application/pdf',buffer:Buffer.from(doc.output('arraybuffer'))});
    await page.getByRole('button',{name:'Use sample invitation'}).click();
    await expect(page.getByRole('status').filter({hasText:'Attached: sample-invitation.pdf'})).toBeVisible();
    expect(await page.locator('input[type=file]').evaluate(input=>input.files[0].name)).toBe('sample-invitation.pdf');
  }
  else await page.locator('input[type=file]').setInputFiles({name:'invitation.pdf',mimeType:'application/pdf',buffer:Buffer.from(doc.output('arraybuffer'))});
  await page.getByText('Send OD Request to Teacher').click();
  await expect(page.getByText('Pending advisor',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Logout'}).click();
  await page.getByRole('button',{name:'HOD demo'}).click();
  await page.locator('nav a[href="/od"]').first().click();
  await expect(page.getByText('No OD applications yet.')).toBeVisible();
  await page.getByRole('button',{name:'Notifications',exact:true}).first().click();
  await expect(page.getByText('New OD request',{exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Notifications',exact:true}).first().click();
  await page.getByRole('button',{name:'Logout'}).click();
  await page.getByRole('button',{name:'Advisor demo'}).click();
  await page.getByRole('button',{name:'Notifications',exact:true}).first().click();
  await expect(page.getByText('New OD request',{exact:true}).first()).toBeVisible();
  await page.getByRole('button',{name:'Notifications',exact:true}).first().click();
  await expect(page).toHaveURL(/\/$/);
  await page.locator('a[href="/od"]:visible').first().click();
  await page.getByText('Approve and forward').click();
  await page.getByRole('button',{name:'Logout'}).click();
  await page.getByRole('button',{name:'HOD demo'}).click();
  await page.getByRole('button',{name:'Notifications',exact:true}).first().click();
  await expect(page.getByText('OD ready for review',{exact:true}).first()).toBeVisible();
  await page.getByRole('button',{name:'Notifications',exact:true}).first().click();
  await expect(page).toHaveURL(/\/$/);
  await page.locator('a[href="/od"]:visible').first().click();
  await page.getByRole('button',{name:'Approve',exact:true}).click();
  await page.getByRole('button',{name:/^Approved/}).click();
  await expect(page.locator('.od-reviews article .badge')).toHaveText('Approved');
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
        await expect(page.getByRole('button', { name })).toBeVisible();
      }
      const logo = page.locator('.auth-07-mobile-logo:visible, .login-hero-image.active:visible').first();
      const a = await logo.boundingBox();
      const b = await heading.boundingBox();
      expect(a && b && (a.x + a.width <= b.x || a.y + a.height <= b.y || b.x + b.width <= a.x)).toBeTruthy();
    });
  }
}

test('student demo shows updates in all categories and remembers applications', async ({page}) => {
  await page.goto('/login');
  await page.getByRole('button',{name:'Student demo'}).click();
  await page.locator('a[href="/updates"]:visible').first().click();
  for (const id of ['hackathons','internships','jobs']) {
    await page.locator('#tab-'+id).click();
    await expect(page.locator('.live-card').first()).toBeVisible();
    await expect(page.locator('.live-card a').first()).toHaveAttribute('href', /^https:\/\//);
  }
  await page.context().route('https://unstop.com/**', route => route.abort());
  await page.context().route('https://remotive.com/**', route => route.abort());
  await page.getByRole('link',{name:/Apply Now/}).first().click();
  await expect(page.getByRole('link',{name:/Applied/})).toBeVisible();
  await page.reload();
  await page.locator('#tab-jobs').click();
  await expect(page.getByRole('link',{name:/Applied/})).toBeVisible();
});

test('OD highlights each short field, blocks today and accepts tomorrow in India',async({page})=>{
  await page.clock.setFixedTime(new Date('2027-01-01T19:00:00Z'));
  await page.goto('/login');
  await page.getByRole('button',{name:'Student demo'}).click();
  await page.locator('nav a[href="/od"]').first().click();
  const input=key=>page.locator('#od-'+key);
  const submit=()=>page.getByText('Send OD Request to Teacher').click();
  await input('event').fill('Science Forum');
  await input('institution').fill('s');
  await input('venue').fill('s');
  await input('starts').fill('2027-01-02');
  await page.getByRole('button',{name:'Use sample invitation'}).click();
  await submit();
  await expect(input('institution')).toBeFocused();
  for (const key of ['institution','venue']) {
    await expect(input(key)).toHaveAttribute('aria-invalid','true');
    await expect(page.locator('#od-error-'+key)).toContainText('3 characters');
  }
  await expect(page.locator('#od-error-starts')).toContainText('tomorrow');
  await input('institution').fill('PSG');
  await input('venue').fill('Coimbatore');
  await input('starts').fill('2027-01-03');
  await input('ends').fill('2027-01-09');
  await expect(page.locator('.od-error')).toHaveCount(0);
  await submit();
  await expect(page.getByText('Pending advisor',{exact:true})).toBeVisible();
});
