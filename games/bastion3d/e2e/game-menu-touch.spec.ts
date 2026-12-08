// Playwright: on a touch device the top bar 菜单 button opens the game menu and pauses the sim.
import { expect, test } from '@playwright/test';
import { ev, open } from './view.ts';

test.use({ hasTouch: true });

test('top bar 菜单 tap opens the game menu and pauses', async ({ page }) => {
  const errors = await open(page, (s) => page.click(s));
  await ev(page, '__dbg.setSpeed(2)');
  await page.locator('#top [data-act="menu"]').tap();
  await expect(page.locator('#game-menu')).toBeVisible();
  expect(await ev(page, '__dbg.SESSION.speed')).toBe(0);
  expect(errors).toEqual([]);
});
