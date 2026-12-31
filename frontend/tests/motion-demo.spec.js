import {test,expect} from '@playwright/test';

test('animated sign-in, pause across login and workspace search',async({page})=>{
  await page.goto('/login');
  const scene=page.locator('.scene');
  const button=name=>page.getByRole('button',{name,exact:true}).first();
  await expect(scene).toHaveAttribute('data-playing','true');
  await expect(scene).toHaveAttribute('data-scene','1',{timeout:15000});
  const frame=()=>scene.locator('canvas').evaluate(canvas=>canvas.toDataURL());
  const first=await frame();
  await expect.poll(async()=>await frame()!==first,{timeout:4000}).toBe(true);
  await button('Pause scenes').click();
  await expect(scene).toHaveAttribute('data-playing','false');
  const still=await frame();
  await page.waitForTimeout(400);
  expect(await frame()===still).toBe(true);
  await button('Expand campus photo').click();
  const viewer=page.getByRole('dialog',{name:'Campus panorama'});
  await expect(viewer).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(viewer).toBeHidden();
  await button('Student demo').click();
  await expect(page.locator('.scene.panorama')).toHaveAttribute('data-playing','false');
  await button('Play scenes').click();
  await expect(scene).toHaveAttribute('data-playing','true');
  await page.keyboard.press('Control+k');
  await page.getByRole('dialog',{name:'Search workspace'}).locator('input').fill('Attendance');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/attendance$/);
  await expect(page.locator('.att-ring').first()).toBeVisible();
});

test('mobile drawer closes with Escape and on route change', async({page})=>{
  await page.setViewportSize({width:360,height:800});
  await page.goto('/login');
  await page.getByRole('button',{name:'Student demo'}).click();
  const toggle=page.getByRole('button',{name:'Open navigation'});
  const drawer=page.getByRole('dialog',{name:'Navigation'});
  await toggle.click();
  await expect(drawer).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(toggle).toBeFocused();
  await toggle.click();
  await drawer.getByRole('link',{name:'Attendance',exact:true}).click();
  await expect(drawer).toBeHidden();
  await expect(page).toHaveURL(/\/attendance$/);
});
