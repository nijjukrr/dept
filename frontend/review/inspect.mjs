import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { mkdir,writeFile } from 'node:fs/promises';
const stage=process.argv[2]||'after';
const baseURL=process.env.OD_TEST_URL||'http://127.0.0.1:4173';
if(!/^http:\/\/127\.0\.0\.1:\d+$/.test(baseURL)) throw Error('Local demo only');
const out='../docs/interface/'+stage;
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome'});
const audit=[];
const widths=[1440,834,390];
const routes={
  Student:['/','/attendance','/timeline','/od','/updates','/teams','/platforms','/leaderboard','/leaderboard?tab=competitive','/leaderboard?tab=cgpa','/profile/sample-1','/edit-profile','/theme'],
  Advisor:['/','/attendance','/timeline','/od','/students','/admin','/admin?tab=approvals','/admin?tab=marksheets'],
  HOD:['/','/attendance','/timeline','/od','/admin','/admin?tab=faculty','/admin?tab=platforms','/admin?tab=manage','/admin?tab=students','/students']
};
for(const [role,paths] of Object.entries(routes)){
  const page=await browser.newPage({baseURL,viewport:{width:1440,height:960}});
  page.setDefaultTimeout(30000);
  page.on('pageerror',e=>console.error(role,e.message));
  await page.addInitScript(()=>{
    localStorage.setItem('theme','light');
    window.measurements={cls:0,lcp:0,events:[]};
    for(const type of ['layout-shift','largest-contentful-paint','event']){
      new PerformanceObserver(list=>{for(const e of list.getEntries()){
        if(type==='layout-shift'&&!e.hadRecentInput) window.measurements.cls+=e.value;
        if(type==='largest-contentful-paint') window.measurements.lcp=e.startTime;
        if(type==='event'&&e.interactionId) window.measurements.events.push(e.duration);
      }}).observe({type,buffered:true,durationThreshold:16});
    }
  });
  async function snap(path){
    await page.locator('#workspace').waitFor();
    await page.locator('.loading-screen').first().waitFor({state:'hidden'});
    for(const width of widths){
      await page.setViewportSize({width,height:width===390?844:960});
      await page.waitForTimeout(width===1440?920:370);
      const key=(path==='/login' || path==='/activate'?'':role+'-')+(path.slice(1).replace(/\W+/g,'-')||'home')+'-'+width;
      const record=await page.evaluate(()=>({
        path:location.pathname, heading:document.querySelector('h1,h2')?.innerText,
        overflow:document.documentElement.scrollWidth-innerWidth,
        metrics:window.measurements,body:document.body.innerText.length
      }));
      if(record.overflow||!record.body)console.log(key,record);
      audit.push({key,...record});
      await sharp(await page.screenshot()).webp({quality:79}).toFile(out+'/'+key+'.webp');
    }
  }
  if(role==='Student'){
    await page.goto('/activate',{waitUntil:'domcontentloaded'});await snap('/activate');
  }
  await page.setViewportSize({width:1440,height:960});
  await page.goto('/login',{waitUntil:'domcontentloaded'});
  if(role==='Student')await snap('/login');
  await page.getByRole('button',{name:role+' demo'}).click();
  await page.locator('.lp-hero').waitFor();
  for(const path of paths){
    if(path!=='/'){
      await page.setViewportSize({width:1440,height:960});
      await page.goto(path,{waitUntil:'domcontentloaded'});
    }
    await snap(path);
  }
  await page.close();
}
await browser.close();
await writeFile(out+'/results.json',JSON.stringify(audit,null,2));
console.log(audit.length,'viewports');
