// Save / load in the page: K saves to IndexedDB, L goes back to it; after a reload the menu offers to continue;
// without IndexedDB a save reports the failure.
import { expect, test } from '@playwright/test';
import { matchStarted, openGame, watchErrors } from '../../../e2e-utils.ts';

test('K saves, L loads; the menu offers to continue; no storage: K says so', async ({ page }) => {
  const errors = await watchErrors(page);
  await openGame(page, 'bastion3d', '#nodraw');
  await page.click('#b-start');
  await matchStarted(page);
  if (!(await page.evaluate('__dbg.G.founded'))) await page.locator('#card [data-act="foundQuick"]').click();
  await page.evaluate(`__dbg.command({ t: 'build', key: 'tower', x: 7, z: 7 }); __dbg.SESSION.speed = 0;`);
  const selected = page.locator('.deputy-bar [aria-pressed="true"]');
  await expect(selected).toHaveText('L3');
  await page.locator('.deputy-bar [data-level="2"]').click();
  const savedStep = (await page.evaluate('__dbg.G.step')) as number;
  await page.keyboard.press('KeyK');
  await expect(page.locator('#msgs')).toContainText('已存档', { timeout: 20_000 });
  await page.locator('.deputy-bar [data-level="0"]').click();
  await expect(selected).toHaveText('关');
  await page.evaluate('__dbg.SESSION.speed = 3');
  await page.waitForFunction(`__dbg.G.step > ${savedStep + 120}`);
  await page.keyboard.press('KeyL');
  await expect(page.locator('#msgs')).toContainText('已读档', { timeout: 20_000 });
  await expect(selected).toHaveText('L2');
  // exact state equality is covered by save.test.ts; here: the game went back to the saved step
  expect(await page.evaluate('__dbg.G.step')).toBeLessThan(savedStep + 60);
  await page.reload();
  await expect(page.locator('#b-load')).toBeVisible({ timeout: 120_000 });
  // without storage (sandboxed iframes, private windows) saving says so instead of throwing; blocked from the start
  // of the page, as there: the save store keeps the database it opened for the menu's continue check
  await page.addInitScript(() => {
    indexedDB.open = () => {
      throw new DOMException('blocked', 'SecurityError');
    };
  });
  await page.reload();
  await expect(page.locator('#b-start')).toBeVisible({ timeout: 120_000 });
  await page.click('#b-start');
  await matchStarted(page);
  await page.keyboard.press('KeyK');
  await expect(page.locator('#msgs')).toContainText('存档失败', { timeout: 20_000 });
  expect(errors).toEqual([]);
});

test('launcher save manager lists all 6 manual slots, deletes a slot, and loads a chosen slot', async ({ page }) => {
  const errors = await watchErrors(page);
  await openGame(page, 'bastion3d', '#nodraw');
  await page.click('#b-start');
  await matchStarted(page);
  if (!(await page.evaluate('__dbg.G.founded'))) await page.locator('#card [data-act="foundQuick"]').click();
  // save into manual slots 1 and 2 from the in-game pause menu
  await page.locator('#top [data-act="menu"]').click();
  await page.locator('#game-menu [data-act="slots"]').click();
  await page.locator('#game-menu [data-slot="1"] [data-act="save"]').click();
  await expect(page.locator('#game-menu [data-slot="1"]')).toContainText('第 0 波', { timeout: 20_000 });
  await page.locator('#game-menu [data-slot="2"] [data-act="save"]').click();
  await expect(page.locator('#game-menu [data-slot="2"]')).toContainText('第 0 波', { timeout: 20_000 });

  // cold reload into launcher and open Save Manager beside Continue
  await page.reload();
  await expect(page.locator('#b-load')).toBeVisible({ timeout: 120_000 });
  await expect(page.locator('#b-saves')).toBeVisible();
  await page.click('#b-saves');
  const menu = page.locator('#game-menu');
  await expect(menu).toHaveAttribute('open', '');
  await expect(menu.locator('.slot')).toHaveCount(7);
  await expect(menu.locator('[data-act="save"]')).toHaveCount(0);

  // delete slot 2 with inline confirmation
  const slot2 = menu.locator('[data-slot="2"]');
  await slot2.locator('[data-act="delete"]').click();
  await slot2.locator('[data-act="yes"]').click();
  await expect(slot2).toContainText('空');

  // load slot 1 directly from the launcher save manager
  await menu.locator('[data-slot="1"] [data-act="load"]').click();
  await matchStarted(page);
  await expect(menu).not.toHaveAttribute('open', '');
  await expect(page.locator('#msgs')).toContainText('已读档', { timeout: 20_000 });
  expect(errors).toEqual([]);
});
