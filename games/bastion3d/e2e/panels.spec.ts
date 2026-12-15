// Playwright: selection panels (soldier stats, unit grid, a clicked zombie, several barracks); WC3 orders.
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

const queues = (page: Page): Promise<number[]> =>
  ev(page, "__dbg.BLD.filter((b) => b.def.key === 'barracks').map((b) => b.queue.length)");

test('buildings: Shift adds, double click takes every barracks on screen, one key trains in each, box select', async ({
  page,
}) => {
  const errors = await open(page, (s) => page.click(s));
  const m = page.mouse;
  // on the ground under two screen points above the soldiers, clear of the console
  await ev(
    page,
    `for (const x of [420, 860]) {
      const p = __dbg.groundAt(x, 230, new (__dbg.camera.position.constructor)());
      __dbg.placeBuilding('barracks', p.x, p.z, true);
    }`,
  );
  await frames(page);
  const [b0, b1] = await project(page, "__dbg.BLD.filter((b) => b.def.key === 'barracks').map((b) => [b.x, 0, b.z])");
  await m.click(...b0);
  expect(await ev(page, '__dbg.sel.bs.size')).toBe(1);
  await page.keyboard.down('Shift');
  await m.click(...b1);
  await page.keyboard.up('Shift');
  expect(await ev(page, '__dbg.sel.bs.size')).toBe(2);

  await m.click(...(await soldierPoints(page))[0]); // soldiers and buildings are never selected together
  expect(await ev(page, '[__dbg.sel.units.size, __dbg.sel.bs.size]')).toEqual([1, 0]);
  await m.dblclick(...b0);
  expect(await ev(page, '[__dbg.sel.units.size, __dbg.sel.bs.size]')).toEqual([0, 2]);
  await expect(page.locator('#sel .ugrid .u')).toHaveCount(2);
  await page.keyboard.press('KeyZ');
  expect(await queues(page)).toEqual([1, 1]);
  await page.locator('#card [data-train="ranger"]').click();
  expect(await queues(page)).toEqual([2, 2]);
  await expect(page.locator('#sel .ugrid .badge')).toHaveText(['2', '2']);

  await m.click(640, 300); // empty ground clears
  expect(await ev(page, '__dbg.sel.bs.size')).toBe(0);
  const pad = 30;
  await m.move(Math.min(b0[0], b1[0]) - pad, Math.min(b0[1], b1[1]) - pad);
  await m.down();
  await m.move(Math.max(b0[0], b1[0]) + pad, Math.max(b0[1], b1[1]) + pad, { steps: 6 });
  await m.up();
  expect(await ev(page, '[__dbg.sel.units.size, __dbg.sel.bs.size]')).toEqual([0, 2]);
  await expect(page.locator('#card [data-act="demolish"]')).toBeVisible();
  // a seen enemy building can be inspected, with no commands
  await ev(
    page,
    `const p = __dbg.groundAt(640, 200, new (__dbg.camera.position.constructor)());
    const b = __dbg.placeBuilding('pool', p.x, p.z, true);
    b.seen = true;
    __dbg.sel.bs.clear();
    __dbg.sel.bs.add(b);`,
  );
  await expect(page.locator('#sel')).toContainText('孵化池');
  await expect(page.locator('#card [data-act="demolish"]')).toHaveCount(0);
  expect(errors).toEqual([]);
});
