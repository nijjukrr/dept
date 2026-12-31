import {chromium} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
const browser=await chromium.launch({channel:'chrome'});
const results=[];
try{
  for(const width of [1440,390]){
    for(const role of ['Student','Advisor','HOD']){
      const page=await browser.newPage({baseURL:'http://127.0.0.1:4173',viewport:{width,height:width===390?844:960}});
      await page.addInitScript(()=>{
        window.metrics={lcp:null,cls:0,events:[]};
        for(const type of ['layout-shift','largest-contentful-paint','event']){
          new PerformanceObserver(list=>{for(const e of list.getEntries()){
            if(type==='layout-shift'&&!e.hadRecentInput)window.metrics.cls+=e.value;
            if(type==='largest-contentful-paint')window.metrics.lcp=e.startTime;
            if(type==='event'&&e.interactionId)window.metrics.events.push(e.duration);
          }}).observe({type,buffered:true,durationThreshold:16});
        }
      });
      async function record(screen){
        await page.waitForTimeout(400);
        const {lcp,cls,events}=await page.evaluate(()=>window.metrics);
        results.push({width,role,screen,lcp,cls,peakInteractionMs:events.length?Math.max(...events):null});
      }
      await page.goto('/login');
      await page.locator('.scene.campus').waitFor();
      await page.evaluate(()=>document.fonts.ready);
      await page.waitForTimeout(1750);
      const click=name=>page.getByRole('button',{name,exact:true}).first().click();
      const campus=page.locator('.scene.campus');
      await campus.press('ArrowRight');
      await page.waitForTimeout(750);
      await campus.press('Space');
      await record('login');
      await campus.press('Space');
      await click(role+' demo');
      await page.locator('.panorama').waitFor();
      await page.reload();
      await page.locator('.panorama').waitFor();
      await page.waitForTimeout(1250);
      await click('Next scene');
      await page.waitForTimeout(750);
      await page.keyboard.press('Control+k');
      await page.getByRole('dialog',{name:'Search workspace'}).waitFor();
      await page.keyboard.type('Attendance',{delay:65});
      await page.keyboard.press('Escape');
      await record('overview');
      await page.close();
    }
  }
}finally{await browser.close()}
console.table(results);
await writeFile('../docs/interface/performance.json',JSON.stringify({chrome:browser.version(),results},null,2));
