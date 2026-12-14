// Playwright: the altar summons one hero; the shop beside it sells items; the inventory uses, sells and moves them;
// the forge toolbar over the inventory salvages and upgrades gear, 一键分解 breaks the backpack's plain gear; great
// drops are announced.
import { expect, type Page, test } from '@playwright/test';
import { IDEF } from '../src/data/items.ts';
import { ev, frames, open, type Pt, project } from './view.ts';

const items = (page: Page): Promise<(string | null)[]> => ev(page, '__dbg.G.hero.items.slice(0, 6)');
const buildingPoint = async (page: Page, key: string): Promise<Pt> =>
  (await project(page, `__dbg.BLD.filter((b) => b.def.key === '${key}').map((b) => [b.x, 0, b.z])`))[0];

/** Runs the sim for `s` seconds without drawing. */
const run = (page: Page, s: number): Promise<void> =>
  ev(page, `{ const d = __dbg; for (let i = 0; i < ${s} * d.SIM_HZ; i++) d.simStep(1 / d.SIM_HZ); }`);

test('hero: the altar summons one hero, the shop sells items; the inventory uses, sells and moves them', async ({
  page,
}) => {
  const errors = await open(page, (s) => page.click(s));
  const m = page.mouse;
  await ev(
    page,
    `__dbg.cheat('gold 5000'); __dbg.cheat('wood 5000');
    const p = __dbg.groundAt(640, 230, new (__dbg.camera.position.constructor)());
    __dbg.placeBuilding('altar', p.x, p.z, true);
    __dbg.placeBuilding('shop', p.x + 3, p.z, true);`,
  );
  await frames(page);
  await m.click(...(await buildingPoint(page, 'altar')));
  await page.keyboard.press('KeyZ');
  await page.keyboard.press('KeyZ'); // the second hero is refused: one at a time
  expect(await ev(page, "__dbg.BLD.find((b) => b.def.key === 'altar').queue")).toEqual(['hero']);

  await run(page, 20);
  await frames(page);
  await m.click(...(await buildingPoint(page, 'shop')));
  const gold = await ev<number>(page, '__dbg.G.gold');
  await page.locator('#card [data-item="sword"]').click();
  await page.locator('#card [data-item="potion"]').click();
  await page.locator('#card [data-item="potion"]').click(); // stacks in the same slot
  expect(await items(page)).toEqual(['sword', 'potion', null, null, null, null]);
  expect(await ev(page, '__dbg.G.gold')).toBe(gold - IDEF.sword.gold - 2 * IDEF.potion.gold);

  const [h] = await project(page, '__dbg.SOL.filter((s) => s.def.hero).map((s) => [s.x, 1, s.z])');
  await m.click(...h);
  await expect(page.locator('#sel .xp')).toHaveCount(1);
  const slots = page.locator('#inv [data-slot]');
  await expect(slots).toHaveCount(12);
  await ev(page, '{ const s = __dbg.SOL.find((s) => s.def.hero); s.hp = 100; }');
  await expect(slots.nth(1).locator('.bd')).toHaveText('2');
  await slots.nth(1).click(); // drink one potion: the other stays, shaded while the heal group cools down
  await frames(page);
  await expect(slots.nth(1).locator('.bd')).toHaveText('1');
  await expect(slots.nth(1).locator('.cd')).toHaveCount(1);
  expect(await ev(page, '__dbg.SOL.find((s) => s.def.hero).hp')).toBeGreaterThan(100);
  await slots.nth(1).click({ modifiers: ['Shift'] }); // sell the last one
  expect(await items(page)).toEqual(['sword', null, null, null, null, null]);

  await slots.nth(0).click({ button: 'right' }); // pick the sword up, drop it in the last slot
  await slots.nth(5).click();
  expect(await items(page)).toEqual([null, null, null, null, null, 'sword']);
  await slots.nth(5).click({ modifiers: ['Shift'] }); // sell
  expect(await items(page)).toEqual([null, null, null, null, null, null]);
  expect(errors).toEqual([]);
});

test('hero skills: learn from the learn page, aim and cast from the card, the ultimate by hotkey', async ({ page }) => {
  const errors = await open(page, (s) => page.click(s));
  await ev(
    page,
    `__dbg.cheat('gold 5000'); __dbg.cheat('wood 5000');
    const p = __dbg.groundAt(640, 230, new (__dbg.camera.position.constructor)());
    const a = __dbg.placeBuilding('altar', p.x, p.z, true);
    __dbg.command({ t: 'train', id: a.id, unit: 'hero' });`,
  );
  await run(page, 20);
  await frames(page);
  const [h] = await project(page, '__dbg.SOL.filter((s) => s.def.hero).map((s) => [s.x, 1, s.z])');
  await page.mouse.click(...h);
  await expect(page.locator('#card [data-act="learnMenu"]')).toHaveCount(1);
  await page.keyboard.press('KeyO');
  await expect(page.locator('#card [data-act="learn"]')).toHaveCount(5);
  await page.keyboard.press('KeyQ');
  expect(await ev(page, '__dbg.G.hero.skills.pierce')).toBe(1);
  await page.keyboard.press('Escape');
  await expect(page.locator('#card [data-act="cast"][data-skill="pierce"]')).toHaveCount(1);

  // a tough zombie 8 m east of the hero; aim pierce at it from the card
  const hp = 'const i = __dbg.Z.id.indexOf(globalThis.__zid); __dbg.Z.mhp[i] - __dbg.Z.hp[i]';
  await ev(
    page,
    `const s = __dbg.SOL.find((s) => s.def.hero);
    const i = __dbg.zSpawn(0, s.x + 8, s.z, true);
    __dbg.Z.hp[i] = __dbg.Z.mhp[i] = 1e6;
    globalThis.__zid = __dbg.Z.id[i];`,
  );
  await run(page, 0.05);
  await frames(page);
  await page.locator('#card [data-act="cast"][data-skill="pierce"]').click();
  await expect(page.locator('.aim-hint')).toContainText('穿刺箭');
  const [z] = await project(
    page,
    '[[__dbg.SOL.find((s) => s.def.hero).x + 8, 0, __dbg.SOL.find((s) => s.def.hero).z]]',
  );
  await page.mouse.click(...z);
  expect(await ev(page, '__dbg.G.hero.cd.pierce')).toBeGreaterThan(0);
  expect(await ev<number>(page, `{ ${hp} }`)).toBeGreaterThan(0);

  await ev(page, "__dbg.cheat('levelup 9')");
  await run(page, 0.1);
  await frames(page);
  await page.keyboard.press('KeyR');
  expect(await ev(page, '__dbg.G.hero.cd.dawn')).toBeGreaterThan(0);
  // learned skills live on the command card (the selection panel shows no skill row)
  await expect(page.locator('#card [data-act="cast"][data-skill="dawn"]')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('forge: near a shop the inventory toolbar salvages and upgrades gear clicked until right click or Esc', async ({
  page,
}) => {
  const errors = await open(page, (s) => page.click(s));
  await ev(
    page,
    `const p = __dbg.groundAt(640, 230, new (__dbg.camera.position.constructor)());
    const a = __dbg.placeBuilding('altar', p.x, p.z, true);
    __dbg.placeBuilding('shop', p.x + 3, p.z, true);
    __dbg.G.gold = 5000;
    __dbg.command({ t: 'train', id: a.id, unit: 'hero' });`,
  );
  await run(page, 20);
  const bow = (q: number) => `{ base: 'bow', q: ${q}, lv: 5, aff: [{ k: 'dmg', v: 8 }] }`;
  await ev(
    page,
    `__dbg.G.hero.items[0] = ${bow(2)}; __dbg.G.hero.items[1] = ${bow(1)}; __dbg.G.hero.items[2] = ${bow(2)};`,
  );
  await frames(page);
  const [h] = await project(page, '__dbg.SOL.filter((s) => s.def.hero).map((s) => [s.x, 1, s.z])');
  await page.mouse.click(...h);
  const slots = page.locator('#inv [data-slot]');
  await page.locator('#inv [data-forge="salvage"]').click();
  await expect(page.locator('#inv [data-forge="salvage"]')).toHaveAttribute('aria-pressed', 'true');
  // the mode stays on: two gears salvaged with one pick of the button
  await slots.nth(0).click();
  await slots.nth(2).click();
  expect(await ev(page, '[__dbg.G.hero.items[0], __dbg.G.hero.items[2]]')).toEqual([null, null]);
  expect(await ev(page, '__dbg.G.mats')).toMatchObject({ scrap: 6, dust: 2 });
  await expect(page.locator('#inv .forge-on')).toHaveText('分解中');
  await slots.nth(1).click({ button: 'right' });
  await expect(page.locator('#inv .forge-on')).toHaveCount(0);
  await page.locator('#inv [data-forge="gearUp"]').click();
  await slots.nth(1).click();
  expect(await ev(page, '__dbg.G.hero.items[1].up')).toBe(1);
  expect(await ev(page, '__dbg.G.mats.scrap')).toBe(4);
  await page.keyboard.press('Escape');
  await expect(page.locator('#inv .forge-on')).toHaveCount(0);
  expect(await ev(page, '__dbg.G.hero.items[1].up')).toBe(1);
  // 一键分解: the backpack's gear up to blue breaks, the purple piece stays
  await ev(page, `__dbg.G.hero.items[6] = ${bow(0)}; __dbg.G.hero.items[7] = ${bow(3)};`);
  await frames(page);
  await page.locator('#inv [data-salvage-bag]').click();
  expect(await ev(page, '[__dbg.G.hero.items[6], __dbg.G.hero.items[7].q]')).toEqual([null, 3]);
  await expect(page.locator('#inv [data-salvage-bag]')).toBeDisabled();
  await expect(page.locator('#sel .stab')).toContainText('材料');
  // a great drop is announced across the screen
  await ev(page, `__dbg.lootAnnounce({ base: 'bow', q: 4, lv: 8, aff: [], leg: 'thunder' })`);
  await expect(page.locator('#loot-banner')).toContainText('雷鸣长弓');
  await expect(page.locator('#loot-flash')).toHaveCount(1);
  await expect(page.locator('#loot-banner')).toHaveCount(0, { timeout: 6000 });
  expect(errors).toEqual([]);
});
