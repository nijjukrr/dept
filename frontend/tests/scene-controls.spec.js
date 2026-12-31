import {test,expect} from '@playwright/test';

test('login gallery wraps around with keyboard navigation and no toolbar',async({page})=>{
  await page.goto('/login');
  const scene=page.locator('.scene.campus');
  await expect(scene).toBeVisible();
  await expect(scene).toHaveAttribute('data-scene','0');
  await expect(scene.locator('.film-controls')).toHaveCount(0);
  await scene.press('ArrowLeft');
  await expect(scene).toHaveAttribute('data-scene','2');
  await scene.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(scene).toHaveAttribute('data-scene','1');
  await page.keyboard.press('End');
  await expect(scene).toHaveAttribute('data-scene','2');
  await page.keyboard.press('Home');
  await expect(scene).toHaveAttribute('data-scene','0');
});

test('scene honors reduced motion and keeps keyboard navigation usable',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/login');
  const scene=page.locator('.scene.campus');
  await expect(scene).toHaveAttribute('data-reduced-motion','true');
  await expect(scene).toHaveAttribute('data-playing','false');
  await expect(scene.locator('.film-controls')).toHaveCount(0);
  await scene.press('ArrowRight');
  await expect(scene).toHaveAttribute('data-scene','1');
});
