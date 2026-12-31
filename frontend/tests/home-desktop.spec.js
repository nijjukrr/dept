import {test,expect} from '@playwright/test';

test.use({viewport:{width:1440,height:900}, reducedMotion:'no-preference'});

test('all dashboard shortcuts form two equal rows without clipped labels', async ({page}) => {
  await page.goto('/login');
  for (const role of ['HOD', 'Advisor', 'Student']) {
    await page.getByRole('button', {name: role + ' demo'}).click();
    const shortcuts = page.locator('.lp-ctas a');
    await expect(shortcuts).toHaveCount(4);
    await page.evaluate(() => document.fonts.ready);
    for (const width of [1440, 1088, 900]) {
      await page.setViewportSize({width, height: 900});
      const boxes = await shortcuts.evaluateAll(links => links.map(link => ({
        x: link.offsetLeft, y: link.offsetTop, w: link.offsetWidth, h: link.offsetHeight,
        clipped: link.scrollWidth > link.clientWidth || link.scrollHeight > link.clientHeight,
      })));
      const [a, b, c, d] = boxes;
      expect(boxes.every(box => Math.abs(box.w - a.w) <= 1 && box.h === a.h && !box.clipped)).toBe(true);
      expect([a.x, b.x]).toEqual([c.x, d.x]);
      expect([a.y, c.y]).toEqual([b.y, d.y]);
      expect(b.x).toBeGreaterThan(a.x + a.w);
      expect(c.y).toBeGreaterThan(a.y + a.h);
    }
    await page.setViewportSize({width:1440, height:900});
    await page.getByRole('button', {name:'Logout'}).click();
  }
});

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
  await expect(cube).toBeVisible();
  await expect.poll(() => cube.evaluate(video => video.currentTime)).toBeGreaterThan(0.3);
  await page.locator('.lp-ctas a[href="/timeline"]').click();
  await expect(page.getByText('Sample schedule')).toBeVisible();
  await expect(page.locator('.semester-sheet li.current')).toHaveCount(1);
  await page.locator('a.user-chip').first().click();
  await expect(page.locator('#add-achievement-btn')).toBeVisible();
  await expect(page.getByText(/Bronze Tier/i)).toHaveCount(0);
});

test('public demo counts display without issuing college points', async ({page})=>{
  await page.addInitScript(()=>localStorage.setItem('theme','dark'));
  await page.route('**/public/platform-stats',route=>route.fulfill({json:{metrics:{
    easySolved:46,mediumSolved:37,hardSolved:4,totalSolved:87
  },score:{easySolved:46,mediumSolved:37,hardSolved:4,easyPoints:460,mediumPoints:740,hardPoints:120,totalScore:1320
  }}}));
  await page.goto('/login');
  await page.getByRole('button',{name:'Student demo'}).click();
  await page.locator('nav a[href="/platforms"]').first().click();
  await page.getByRole('button',{name:'Connect LeetCode'}).first().click();
  await page.locator('form input').first().fill('samplehandle');
  await page.getByRole('button',{name:'Connect Account'}).click();
  await expect(page.getByText('87 solved',{exact:true})).toBeVisible();
  await expect(page.getByText('1320 PTS',{exact:true})).toBeVisible();
  await page.locator('nav a[href="/leaderboard"]').first().click();
  await page.getByRole('button',{name:'Competitive Coding Leaderboard'}).click();
  await expect(page.getByText('1320 pts',{exact:true}).first()).toBeVisible();
  await expect(page.getByText('87 problems',{exact:true})).toBeVisible();
  await page.locator('nav a[href="/platforms"]').first().click();
  const disconnect = page.getByRole('button',{name:'Disconnect',exact:true});
  await disconnect.first().click();
  await expect(disconnect).toHaveCount(2);
  await disconnect.last().click();
  await expect(page.getByRole('button',{name:'Connect LeetCode'}).first()).toBeVisible();
  await page.getByRole('button',{name:'Logout'}).click();
  await expect(page.getByText(/scheduled for deletion/i)).toHaveCount(0);
  await page.setViewportSize({width:810,height:850});
  if(await page.locator('html').getAttribute('data-theme')==='light') await page.getByRole('button',{name:'Switch to dark mode'}).click();
  await expect(page.locator('.sign-in')).toHaveCSS('background-color','rgb(27, 30, 33)');
  await expect(page.locator('.entry')).toHaveCSS('background-color','rgb(27, 30, 33)');
});

for (const theme of ['light', 'dark']) {
  test('cube loops through hover and resumes after drag in ' + theme, async ({ page }) => {
    await page.addInitScript(t => localStorage.setItem('theme', t), theme);
    await page.goto('/login');
    await page.getByRole('button', { name: 'Student demo' }).click();
    const cube = page.locator('video.hero-360-canvas');
    await expect(cube).toHaveAttribute('src', '/hero-frames/' + theme + '-loop.mp4');
    await expect.poll(() => cube.evaluate(v => v.currentTime)).toBeGreaterThan(0.25);
    await cube.hover();
    const box = await cube.boundingBox();
    await page.mouse.move(box.x + box.width * 0.75, box.y + box.height / 2, { steps: 10 });
    const stats = await cube.evaluate(async v => {
      const start = v.getVideoPlaybackQuality();
      const duration = v.duration;
      let previous, maxGap = 0, displayed = 0, looped = false;
      let lastTime = v.currentTime;
      function sample(now, frame) {
        if (previous) maxGap = Math.max(maxGap, now - previous);
        previous = now;
        if (frame.mediaTime < lastTime - 1) looped = true;
        lastTime = frame.mediaTime;
        displayed++;
        id = v.requestVideoFrameCallback(sample);
      }
      let id = v.requestVideoFrameCallback(sample);
      await new Promise(resolve => setTimeout(resolve, (duration + 0.5) * 1000));
      v.cancelVideoFrameCallback(id);
      const end = v.getVideoPlaybackQuality();
      return { maxGap, displayed, looped, frames: end.totalVideoFrames - start.totalVideoFrames,
        dropped: end.droppedVideoFrames - start.droppedVideoFrames, duration };
    });
    console.log(theme, stats);
    expect(stats.looped).toBe(true);
    expect(stats.maxGap).toBeLessThan(200);
    expect(stats.frames - stats.dropped).toBeGreaterThan(24 * stats.duration);
    expect(stats.frames).toBeGreaterThan(50 * stats.duration);
    await page.mouse.down();
    await expect.poll(() => cube.evaluate(v => v.paused)).toBe(true);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.up();
    await expect.poll(() => cube.evaluate(v => v.paused)).toBe(false);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect.poll(() => cube.evaluate(v => v.paused)).toBe(true);
  });
}
