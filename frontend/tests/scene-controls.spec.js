import {test,expect} from '@playwright/test';

test('login scene controls wrap around and support keyboard navigation',async({page})=>{
  await page.goto('/login');
  const scene=page.locator('.scene.campus');
  await expect(scene).toBeVisible();
  await expect(scene).toHaveAttribute('data-scene','0');
  await scene.getByRole('button',{name:'Previous scene'}).click();
  await expect(scene).toHaveAttribute('data-scene','2');
  await scene.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(scene).toHaveAttribute('data-scene','1');
  await page.keyboard.press('End');
  await expect(scene).toHaveAttribute('data-scene','2');
  await page.keyboard.press('Home');
  await expect(scene).toHaveAttribute('data-scene','0');
});

test('scene honors reduced motion and keeps controls usable',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/login');
  const scene=page.locator('.scene.campus');
  await expect(scene).toHaveAttribute('data-reduced-motion','true');
  await expect(scene.getByRole('button',{name:'Previous scene'})).toBeEnabled();
  await expect(scene.getByRole('button',{name:'Next scene'})).toBeEnabled();
  await expect(scene.getByRole('button',{name:/scenes$/})).toHaveCount(0);
  await scene.getByRole('button',{name:'Next scene'}).click();
  await expect(scene).toHaveAttribute('data-scene','1');
});
