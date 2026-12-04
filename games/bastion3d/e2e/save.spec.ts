// Save / load in the page: K saves to IndexedDB, L goes back to it; after a reload the menu offers to continue.
import { expect, test } from '@playwright/test';
import { distUrl, watchErrors } from '../../../e2e-utils.ts';

test('K saves, L loads; the menu offers to continue', async ({ page }) => {
  const errors = await watchErrors(page);
  await page.goto(distUrl('bastion3d'));
  await page.waitForFunction(() => (window as { __ready?: boolean }).__ready, null, { timeout: 120_000 });
  await page.evaluate('__dbg.renderer.render = () => {}'); // software WebGL: skip drawing, logic still runs
  await page.click('#b-start');
  await page.evaluate(`__dbg.command({ t: 'build', key: 'tower', x: 7, z: 7 }); __dbg.G.speed = 0;`);
  const savedStep = (await page.evaluate('__dbg.G.step')) as number;
  await page.keyboard.press('KeyK');
  await expect(page.locator('#msgs')).toContainText('已存档', { timeout: 20_000 });
  await page.evaluate('__dbg.G.speed = 3');
  await page.waitForFunction(`__dbg.G.step > ${savedStep + 120}`);
  await page.keyboard.press('KeyL');
  await expect(page.locator('#msgs')).toContainText('已读档', { timeout: 20_000 });
  // exact state equality is covered by save.test.ts; here: the game went back to the saved step
  expect(await page.evaluate('__dbg.G.step')).toBeLessThan(savedStep + 60);
  await page.reload();
  await expect(page.locator('#b-load')).toBeVisible({ timeout: 120_000 });
  expect(errors).toEqual([]);
});
