// Playwright: selection panels (soldier stats, unit grid, a clicked zombie); WC3 orders by key, card, right click.
import { expect, type Page, test } from '@playwright/test';
import { ev, frames, open, type Pt, project, soldierPoints } from './view.ts';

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

  await m.click(...(await sleeper(page, 3, 12)));
  expect(await ev(page, '[__dbg.sel.units.size, __dbg.sel.z !== null]')).toEqual([0, true]);
  await expect(page.locator('#sel h3.foe')).toHaveText('行尸');
  await expect(page.locator('#sel .stats')).toContainText('沉睡');
  expect(errors).toEqual([]);
});

const kinds = (page: Page): Promise<string[]> => ev(page, '[...__dbg.sel.units].map((s) => s.order.kind)');
/** A sleeping walker at (x, z) and its screen point. */
async function sleeper(page: Page, x: number, z: number): Promise<Pt> {
  const i = await ev<number>(page, `__dbg.zSpawn(0, ${x}, ${z}, false)`);
  await frames(page);
  return (await project(page, `[[__dbg.Z.x[${i}], 0.8, __dbg.Z.z[${i}]]]`))[0];
}

test('orders: hotkeys aim then click, stop / hold at once, card buttons, right click attacks a zombie', async ({
  page,
}) => {
  const errors = await open(page, (s) => page.click(s));
  const m = page.mouse;
  await m.dblclick(...(await soldierPoints(page))[0]);
  const ground: Pt = [640, 300];
  await page.keyboard.press('KeyA');
  await expect(page.locator('body.aim')).toHaveCount(1);
  await m.click(...ground);
  expect(new Set(await kinds(page))).toEqual(new Set(['attack']));
  await expect(page.locator('body.aim')).toHaveCount(0);

  await page.keyboard.press('KeyH');
  expect(new Set(await kinds(page))).toEqual(new Set(['hold']));
  await page.keyboard.press('KeyP');
  await m.click(...ground, { button: 'right' }); // right click drops the aimed order
  expect(new Set(await kinds(page))).toEqual(new Set(['hold']));

  await page.locator('#card [data-order="patrol"]').click();
  await m.click(...ground);
  expect(new Set(await kinds(page))).toEqual(new Set(['patrol']));
  await m.click(...ground, { button: 'right' });
  expect(new Set(await kinds(page))).toEqual(new Set(['move']));

  await m.click(...(await sleeper(page, 3, 12)), { button: 'right' });
  expect(new Set(await kinds(page))).toEqual(new Set(['target']));
  await page.keyboard.press('KeyS');
  expect(new Set(await kinds(page))).toEqual(new Set(['stop']));
  expect(errors).toEqual([]);
});
