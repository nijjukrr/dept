import {chromium} from '@playwright/test';
import sharp from 'sharp';
const browser=await chromium.launch({channel:'chrome'});
const out='../docs/interface/after/';
try{
  const page=await browser.newPage({baseURL:'http://127.0.0.1:4173',viewport:{width:1440,height:960}});
  await page.addInitScript(()=>localStorage.setItem('theme','dark'));
  await page.goto('/login');
  const button=name=>page.getByRole('button',{name,exact:true}).first();
  const snap=async key=>{
    await page.waitForTimeout(1100);
    await sharp(await page.screenshot()).webp({quality:84}).toFile(out+key+'.webp');
  };
  await page.locator('.scene.campus').press('Space');
  await snap('dark-login');
  await page.locator('.scene.campus').press('ArrowRight');
  await snap('dark-sculpture');
  await button('HOD demo').click();
  await page.locator('.panorama').waitFor();
  await button('Previous scene').click();
  await snap('dark-hod');
  await page.evaluate(()=>localStorage.setItem('scene-motion','off'));
  await page.addInitScript(()=>localStorage.setItem('theme','light'));
  await page.setViewportSize({width:390,height:844});
  await page.goto('/admin?tab=students');
  await page.locator('.roster-person').first().waitFor();
  await snap('HOD-admin-tab-students-390');
  console.log(await page.locator('.roster-person').first().boundingBox());
  await page.getByRole('button',{name:'Student',exact:true}).first().click();
  await page.locator('.column-menu summary').click();
  const choice=page.locator('.column-menu input').first();
  await choice.uncheck();
  await page.reload();
  await page.locator('.roster-person').first().waitFor();
  if(await choice.isChecked())throw Error('Column preference was lost');
  if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('Overflow on roster');
  console.log('Roster column preference retained');
}finally{await browser.close()}
