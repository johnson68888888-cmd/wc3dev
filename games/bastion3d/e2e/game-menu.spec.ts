// Playwright: Esc with nothing to cancel opens the game menu (sim paused); Esc closes it and resumes; the settings
// page, a slot save that enables 读档, and back to the start menu.
import { expect, test } from '@playwright/test';
import { ev, open } from './view.ts';

test('Esc game menu: pause, resume, settings page, save, back to the start menu', async ({ page }) => {
  const errors = await open(page, (s) => page.click(s));
  const menu = page.locator('#game-menu');
  await ev(page, '__dbg.setSpeed(2); __dbg.sel.units.clear(); __dbg.sel.bs.clear(); __dbg.sel.z = null');

  await page.keyboard.press('Escape');
  await expect(menu).toBeVisible();
  expect(await ev(page, '__dbg.SESSION.speed')).toBe(0);
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  expect(await ev(page, '__dbg.SESSION.speed')).toBe(2);

  await page.keyboard.press('Escape');
  await menu.locator('[data-act="settings"]').click();
  await menu.locator('[data-tab="sound"]').click();
  await expect(menu.locator('.vol').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu.locator('[data-act="resume"]')).toBeVisible();

  await menu.locator('[data-act="slots"]').click();
  const slot = menu.locator('[data-slot="1"]');
  await expect(slot.locator('[data-act="load"]')).toBeDisabled();
  await slot.locator('[data-act="save"]').click();
  await expect(page.locator('#msgs')).toContainText('已存入存档位 1', { timeout: 20_000 });
  await expect(slot.locator('[data-act="load"]')).toBeEnabled();
  await page.keyboard.press('Escape');
  await expect(menu.locator('[data-act="resume"]')).toBeVisible();
  await menu.locator('[data-act="quit"]').click();
  await expect(menu).toBeHidden();
  await expect(page.locator('#menu')).toBeVisible();
  await expect(page.locator('#b-load')).toBeVisible();
  expect(await ev(page, '__dbg.SESSION.speed')).toBe(0);
  expect(errors).toEqual([]);
});
