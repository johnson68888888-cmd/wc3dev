// Playwright: the selection panel shows a soldier's stats, a unit grid for many soldiers, and a clicked zombie.
import { expect, test } from '@playwright/test';
import { ev, frames, open, project, soldierPoints } from './view.ts';

test('panels: soldier stats, unit grid, a clicked zombie', async ({ page }) => {
  const errors = await open(page, (s) => page.click(s));
  const m = page.mouse;
  const [s0] = await soldierPoints(page);
  await m.click(...s0);
  await expect(page.locator('#sel .stats')).toContainText('击杀');

  await m.dblclick(...s0);
  const n = await ev<number>(page, '__dbg.sel.units.size');
  expect(n).toBeGreaterThan(1);
  await expect(page.locator('#sel .ugrid .u')).toHaveCount(n);
  await page
    .locator('#sel .ugrid .u')
    .nth(1)
    .click({ modifiers: ['Shift'] });
  expect(await ev(page, '__dbg.sel.units.size')).toBe(n - 1);
  await page.locator('#sel .ugrid .u').first().click();
  expect(await ev(page, '__dbg.sel.units.size')).toBe(1);

  const i = await ev<number>(page, '__dbg.zSpawn(0, 3, 12, false)');
  await frames(page);
  const [zp] = await project(page, `[[__dbg.Z.x[${i}], 0.8, __dbg.Z.z[${i}]]]`);
  await m.click(...zp);
  expect(await ev(page, '[__dbg.sel.units.size, __dbg.sel.z?.row]')).toEqual([0, i]);
  await expect(page.locator('#sel h3.foe')).toHaveText('行尸');
  await expect(page.locator('#sel .stats')).toContainText('沉睡');
  expect(errors).toEqual([]);
});
