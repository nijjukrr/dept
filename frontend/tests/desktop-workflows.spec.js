import {test,expect} from '@playwright/test';
test.use({viewport:{width:1366,height:900},actionTimeout:9000});
async function enter(page,role){
  if (!page.url().endsWith('/login')) {
    if (page.url()==='about:blank') await page.goto('/login');
    else await page.getByRole('button',{name:'Logout'}).click();
  }
  await page.getByRole('button',{name:role+' demo'}).click();
  await expect(page.locator('.lp-hero')).toBeVisible();
  expect(await page.locator('.navbar-links').evaluate(n=>n.scrollWidth-n.clientWidth)).toBeLessThan(2);
}
const click=(page,name)=>page.getByRole('button',{name,exact:true}).first().click();
const nav=(page,path)=>page.locator('nav a[href="/'+path+'"]').first().click();

test('advisor uploads sample schedule and marks then student reads them',async({page})=>{
  await enter(page,'Advisor');
  await expect(page.locator('a[href="/publish"]')).toHaveCount(0);
  await nav(page,'timeline');
  await click(page,'Use sample schedule');
  await click(page,'Publish timeline');
  await expect(page.getByText('Timeline published.')).toBeVisible();
  await nav(page,'admin');
  await page.getByText('Marksheets',{exact:true}).first().click();
  await click(page,'Upload Marksheet');
  await click(page.getByRole('dialog',{name:'Marksheet Upload'}),'Use sample marksheet');
  await click(page,'Process & Update Marks');
  await expect(page.getByText(/Marksheet Processed/)).toBeVisible({timeout:10000});
  await click(page,'Close & Refresh');
  await enter(page,'Student');
  await page.locator('a.user-chip').first().click();
  await expect(page.getByText('SGPA: 8.00')).toBeVisible({timeout:6000});
});

test('HOD adds teacher and deletes fictional student', async({page})=>{
  await enter(page,'HOD');
  await nav(page,'admin');
  await page.locator('[role="tabpanel"]:visible').getByText('Teachers',{exact:true}).click();
  await click(page,'Add Teacher');
  await page.getByPlaceholder('e.g. DR. ANITA K').fill('Demo Mentor');
  await page.getByPlaceholder('advisor@cse.portal').fill('mentor@example.invalid');
  await page.getByRole('button',{name:'Add Teacher',exact:true}).last().click();
  await expect(page.getByText('Demo Mentor',{exact:true})).toBeVisible({timeout:5000});
  await page.getByText('Manage',{exact:true}).first().click();
  const row=page.locator('.manage-table-row').filter({hasText:'Bea Aster'}).first();
  await row.getByLabel('More student actions').click();
  await page.getByText('Delete Student',{exact:true}).first().click();
  await click(page,'Yes, Delete');
  await expect(row).toHaveCount(0);
});

for (const approve of [false,true]) test('advisor '+(approve?'approves':'rejects')+' certificate and student is notified',async({page})=>{
  await enter(page,'Student');
  await page.locator('a.user-chip').first().click();
  await page.locator('#add-achievement-btn').click();
  await page.getByPlaceholder('e.g. Smart India Hackathon 2025 Winner').fill('Campus innovation day');
  await page.getByText('Select position').first().click();
  await page.getByText('Participated',{exact:true}).first().click();
  await click(page,'Use sample certificate');
  await expect(page.getByText('sample-certificate.pdf').first()).toBeVisible();
  await click(page,'Add Achievement');
  await enter(page,'Advisor');
  await click(page,'Notifications');
  await page.getByText('Achievement to review',{exact:true}).first().click();
  await expect(page.getByText(/Inspect Document/).first()).toBeVisible({timeout:6000});
  await click(page,approve?'Approve & Award':'Reject');
  if(!approve) await click(page,'Confirm Rejection');
  await enter(page,'Student');
  await click(page,'Notifications');
  await expect(page.getByText('Achievement '+(approve?'approved':'rejected'),{exact:true}).first()).toBeVisible({timeout:6000});
});

test('Friday OD leads to a Monday meeting, advisor reminder and HOD confirmation',async({page})=>{
  await page.clock.setFixedTime(new Date('2027-01-11T04:00:00Z'));
  await enter(page,'Student');
  await nav(page,'od');
  await page.getByPlaceholder('e.g. Smart India Hackathon Finals').fill('Innovation Forum');
  await page.getByPlaceholder('e.g. PSG Tech').fill('Demo College');
  await page.getByPlaceholder('e.g. Coimbatore').fill('Demo Hall');
  for(const field of await page.locator('input[type=date]').all()) await field.fill('2027-01-15');
  await click(page,'Use sample invitation');
  await page.getByText('Send OD Request to Teacher').click();
  await expect(page.getByText('Pending advisor',{exact:true})).toBeVisible();
  await enter(page,'Advisor');
  await nav(page,'od');
  await click(page,'Approve and forward');
  await enter(page,'HOD');
  await nav(page,'od');
  await click(page,'Approve');
  await expect(page.locator('.meeting-note')).toContainText(/18 Jan,? 2027/);
  await expect(page.getByText('Alert advisor')).toHaveCount(0);
  await enter(page,'Student');
  await click(page,'Notifications');
  await page.getByText('OD · Approved',{exact:true}).first().click();
  await expect(page.locator('.meeting-note')).toContainText('Meet the HOD');
  await page.clock.setFixedTime(new Date('2027-01-18T04:00:00Z'));
  await enter(page,'HOD');
  await nav(page,'od');
  await click(page,'Alert advisor');
  await enter(page,'Advisor');
  await click(page,'Notifications');
  await page.getByText('Please remind the student to meet the HOD').first().click();
  await click(page,'Remind student');
  await enter(page,'Student');
  await click(page,'Notifications');
  await page.getByText('Please meet the HOD to report your event result').first().click();
  await enter(page,'HOD');
  await nav(page,'od');
  await click(page,'Mark as met');
  await expect(page.getByText('HOD meeting completed',{exact:true}).first()).toBeVisible();
  await expect(page.getByText('Alert advisor')).toHaveCount(0);
});

test('HOD can load a past OD and import a sample student CSV',async({page})=>{
  await page.clock.setFixedTime(new Date('2027-01-18T04:00:00Z'));
  await enter(page,'HOD');
  await nav(page,'od');
  await click(page,'Load past event for follow-up');
  await expect(page.getByText('Alert advisor',{exact:true})).toBeVisible();
  await nav(page,'admin');
  await page.getByText('Manage',{exact:true}).first().click();
  await click(page,'Import CSV');
  await page.getByText(/I Understand, Continue/).click();
  await click(page,'Use sample roster');
  await page.getByText(/Import 1 Students/).click();
  await expect(page.getByText(/Import Complete/)).toBeVisible();
});

test('OD rejection reaches both student and advisor',async({page})=>{
  await enter(page,'Student');
  await nav(page,'od');
  await page.getByPlaceholder('e.g. Smart India Hackathon Finals').fill('Demo seminar');
  await page.getByPlaceholder('e.g. PSG Tech').fill('Demo College');
  await page.getByPlaceholder('e.g. Coimbatore').fill('Demo Hall');
  const day=new Date(Date.now()+5*86400000).toISOString().slice(0,10);
  for(const field of await page.locator('input[type=date]').all()) await field.fill(day);
  await click(page,'Use sample invitation');
  await page.getByText('Send OD Request to Teacher').click();
  await expect(page.getByText('Pending advisor',{exact:true})).toBeVisible();
  await enter(page,'Advisor');
  await nav(page,'od');
  await click(page,'Approve and forward');
  await enter(page,'HOD');
  await nav(page,'od');
  await click(page,'Reject');
  for(const role of ['Advisor','Student']){
    await enter(page,role);
    await click(page,'Notifications');
    await page.getByText('OD · Rejected',{exact:true}).first().click();
    await expect(page.locator('.od-reviews article .badge').first()).toHaveText('Rejected');
  }
});

test('HOD home shortcut manages a demo teacher', async ({page}) => {
  await enter(page, 'HOD');
  await page.getByRole('link', {name:'Manage teachers', exact:true}).click();
  await click(page, 'Add Teacher');
  await page.getByPlaceholder('e.g. DR. ANITA K').fill('Demo Mentor');
  await page.getByPlaceholder('advisor@cse.portal').fill('mentor@example.invalid');
  await page.getByRole('button',{name:'Add Teacher',exact:true}).last().click();
  const row = page.locator('.manage-table-row').filter({hasText:'Demo Mentor'});
  await row.getByRole('button',{name:'Edit'}).click();
  await page.getByPlaceholder('e.g. Assistant Professor, HOD').fill('Assistant Professor');
  await click(page,'Save Advisor Mapping');
  await expect(row).toContainText('Assistant Professor');
  await page.reload();
  await expect(row).toContainText('Assistant Professor', {timeout:10000});
  await row.getByLabel('More faculty actions').click();
  await click(page,'Delete Teacher');
  await click(page,'Delete Faculty');
  await expect(row).toHaveCount(0);
  await page.reload();
  await expect(page.getByText('Demo Advisor',{exact:true})).toBeVisible();
  await expect(row).toHaveCount(0);
});

test('Advisor can process and re-upload the sample marksheet from the home shortcut', async ({page}) => {
  await enter(page, 'HOD');
  await expect(page.locator('a[href="/admin?tab=marksheets"]')).toHaveCount(0);
  await page.goto('/admin?tab=marksheets');
  await expect(page.locator('.admin-header + .tab-bar:visible').getByText('Teachers',{exact:true})).toBeVisible();
  await expect(page.getByText(/Upload Marksheet|^Marksheets$/)).toHaveCount(0);
  await enter(page, 'Advisor');
  await page.locator('a[href="/admin?tab=marksheets"]:visible').first().click();
  await expect(page.getByRole('button',{name:'Upload Marksheet',exact:true})).toBeVisible();
  await expect(page.locator('.admin-header a[href="/od"]')).toHaveCount(0);
  const download = page.waitForEvent('download');
  await page.getByText('Download sample PDF').click();
  const pdf = await download;
  expect(pdf.suggestedFilename()).toBe('sample-marksheet.pdf');
  for (const direct of [true,false]) {
    await click(page,direct ? 'Use sample marksheet' : 'Upload Marksheet');
    if (!direct) await page.locator('#marksheet-file').setInputFiles({
      name:pdf.suggestedFilename(), mimeType:'application/pdf',
      buffer:await (await import('node:fs/promises')).readFile(await pdf.path())
    });
    await expect(page.getByText('sample-marksheet.pdf',{exact:true})).toBeVisible();
    await click(page,'Process & Update Marks');
    await expect(page.getByText('Students Updated').locator('..')).toContainText('5');
    await click(page,'Close & Refresh');
  }
  await page.reload();
  await enter(page,'Student');
  await page.locator('a.user-chip').first().click();
  await expect(page.getByText('SGPA: 8.00')).toBeVisible();
  await expect(page.getByText('Use sample marksheet')).toHaveCount(0);
  await nav(page,'leaderboard');
  await click(page,'Academic CGPA Leaderboard');
  await expect(page.getByText('8.30',{exact:true}).first()).toBeVisible();
  await expect(page.getByText('7.90',{exact:true}).first()).toBeVisible();
});
