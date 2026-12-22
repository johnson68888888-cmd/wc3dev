// Playwright: the altar summons one hero; the shop beside it sells gear (worn in its slot) and potions (the consumable
// bar); the inventory uses, sells and moves them;
// the forge toolbar over the inventory salvages and upgrades gear, 一键分解 breaks the backpack's plain gear; great
// drops are announced.
import { expect, type Locator, type Page, test } from '@playwright/test';
import { HERO_TOTAL_SLOTS, POT0 } from '../src/data/hero.ts';
import { IDEF } from '../src/data/items.ts';
import { select } from './ui-scenes.ts';
import { ev, frames, open, type Pt, project } from './view.ts';

/** The hero's filled slots as [slot, item key] (shop gear by its shop key, other gear by its base). */
const items = (page: Page): Promise<Array<[number, string]>> =>
  ev(
    page,
    `__dbg.G.hero.items.flatMap((it, i) =>
      it === null ? [] : [[i, typeof it === 'string' ? it : (it.shop ?? it.base)]])`,
  );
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
    `__dbg.cheat('gold 2000'); __dbg.cheat('wood 1000');
    const p = __dbg.groundAt(640, 230, new (__dbg.camera.position.constructor)());
    __dbg.placeBuilding('altar', p.x, p.z, true);
    __dbg.placeBuilding('shop', p.x + 3, p.z, true);`,
  );
  await frames(page);
  await m.click(...(await buildingPoint(page, 'altar')));
  await page.locator('[data-train="hero"]').hover();
  await frames(page);
  await expect(page.getByText('免费', { exact: true }).first()).toBeVisible();
  const funds = '__dbg.G.wallet[0]';
  const before = await ev(page, funds);
  await page.keyboard.press('KeyZ');
  expect(await ev(page, funds)).toEqual(before);
  await page.keyboard.press('KeyZ'); // the second hero is refused: one at a time
  expect(await ev(page, "__dbg.BLD.find((b) => b.def.key === 'altar').queue")).toEqual(['hero']);

  await run(page, 20);
  await frames(page);
  await m.click(...(await buildingPoint(page, 'shop')));
  const gold = await ev<number>(page, '__dbg.G.wallet[0].gold');
  await page.locator('#card [data-item="sword"]').click();
  await page.locator('#card [data-item="potion"]').click();
  await page.locator('#card [data-item="potion"]').click(); // stacks in the same slot
  expect(await items(page)).toEqual([
    [0, 'sword'],
    [POT0, 'potion'],
  ]);
  expect(await ev(page, '__dbg.G.wallet[0].gold')).toBe(gold - IDEF.sword.gold - 2 * IDEF.potion.gold);

  const [h] = await project(page, '__dbg.SOL.filter((s) => s.def.hero).map((s) => [s.x, 1, s.z])');
  await m.click(...h);
  await expect(page.locator('#sel .xp')).toHaveCount(1);
  const slots = page.locator('#inv [data-slot]');
  await expect(slots).toHaveCount(HERO_TOTAL_SLOTS);
  await expect(page.locator('#sel .power')).toContainText(/战力 \d+/);
  await page.locator('#sel .portrait.go').click(); // the camera moves onto the hero; the selection stays
  await expect(page.locator('#sel .xp')).toHaveCount(1);
  await useSellMove(page, slots);
  expect(errors).toEqual([]);
});

/** On the selected hero's inventory: drink and sell potions on the bar, move the sword to the backpack and back. */
async function useSellMove(page: Page, slots: Locator): Promise<void> {
  await ev(page, '{ const s = __dbg.SOL.find((s) => s.def.hero); s.hp = 100; }');
  const pot = slots.nth(POT0);
  await expect(pot.locator('.bd')).toHaveText('2');
  await pot.click(); // drink one potion: the other stays, shaded while the heal group cools down
  await frames(page);
  await expect(pot.locator('.bd')).toHaveText('1');
  await expect(pot.locator('.cd')).toHaveCount(1);
  expect(await ev(page, '__dbg.SOL.find((s) => s.def.hero).hp')).toBeGreaterThan(100);
  await pot.click({ modifiers: ['Shift'] }); // sell the last one
  expect(await items(page)).toEqual([[0, 'sword']]);

  await slots.nth(0).click({ button: 'right' }); // pick the sword up, drop it in the last backpack slot
  await slots.nth(POT0 - 1).click();
  expect(await items(page)).toEqual([[POT0 - 1, 'sword']]);
  await slots.nth(POT0 - 1).click(); // a click wears it again
  expect(await items(page)).toEqual([[0, 'sword']]);
  await slots.nth(0).click({ modifiers: ['Shift'] }); // sell
  expect(await items(page)).toEqual([]);
}

test('square skill sockets and fully readable wishes at desktop HUD scales', async ({ page }) => {
  const errors = await open(page, (s) => page.click(s));
  await ev(page, "__dbg.heroSpawned(__dbg.uSpawn('hero', 2, 4))");
  await select(page, '[__dbg.heroUnit()]');
  await page.locator('[data-wish]').click();
  const panel = page.locator('.workshop.wish');
  await expect(panel.locator('.legend-option')).toHaveCount(4);
  for (const [width, height] of [
    [1280, 720],
    [1920, 1080],
    [2560, 1440],
  ]) {
    await page.setViewportSize({ width, height });
    await frames(page);
    const sizes = await page.locator('#card [data-skill]').evaluateAll((buttons) =>
      buttons.map((b) => {
        const box = b.getBoundingClientRect();
        const art = b.querySelector('.ic.painted')?.getBoundingClientRect();
        return !!art && Math.abs(box.width - box.height) < 1 && art.width >= box.width * 0.92;
      }),
    );
    expect(sizes).toEqual([true, true, true, true, true]);
    expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(
      true,
    );
    await expect(panel).toHaveCSS('scrollbar-width', 'none');
  }
  await panel.locator('.legend-option').last().click();
  await expect(panel).toHaveCount(0);
  expect(errors).toEqual([]);
});

async function pickTalentAndUpgrade(page: Page): Promise<void> {
  const tier = page.locator('#card [data-tier="3"]');
  const trigger = tier.locator('[data-act="talentOpen"]');
  const choice = tier.locator('[data-talent="3-1"]');
  await trigger.hover();
  await expect(tier.locator('[data-act="talent"]')).toHaveCount(2);
  await expect(tier.locator('[data-act="talent"] .ic.painted')).toHaveCount(2);
  await choice.hover();
  await choice.click();
  await expect(choice).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(choice).toHaveCount(0);
  await trigger.hover();
  await choice.click();
  await page.mouse.move(30, 30);
  await expect(choice).toHaveCount(0);
  await trigger.hover();
  await expect(choice).toHaveAttribute('aria-pressed', 'false');
  await choice.click();
  await choice.click();
  await expect(tier).toHaveAttribute('data-state', 'chosen');
  await expect(tier.locator('button')).toHaveCount(1);
  expect(await ev(page, '__dbg.G.hero.talents[3]')).toBe(1);
  await page.locator('[data-upgrade="aura"]').click();
  expect(await ev(page, '__dbg.G.hero.skills.aura')).toBe(1);
}

test('hero skills: upgrade in place, aim and cast from the card, the ultimate by hotkey', async ({ page }) => {
  const errors = await open(page, (s) => page.click(s));
  await ev(
    page,
    `__dbg.cheat('gold 2000'); __dbg.cheat('wood 1000');
    const p = __dbg.groundAt(640, 230, new (__dbg.camera.position.constructor)());
    const a = __dbg.placeBuilding('altar', p.x, p.z, true);
    __dbg.command({ t: 'train', id: a.id, unit: 'hero' });`,
  );
  await run(page, 20);
  await frames(page);
  const [h] = await project(page, '__dbg.SOL.filter((s) => s.def.hero).map((s) => [s.x, 1, s.z])');
  await page.mouse.click(...h);
  await expect(page.locator('#card [data-act="build"]')).toHaveCount(0);
  await expect(page.locator('#card .talent-slot')).toHaveCount(4);
  await page.keyboard.down('KeyO');
  await page.keyboard.press('KeyQ');
  await page.keyboard.up('KeyO');
  expect(await ev(page, '__dbg.G.hero.skills.pierce')).toBe(1);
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
  await pickTalentAndUpgrade(page);
  await page.keyboard.press('KeyR');
  expect(await ev(page, '__dbg.G.hero.cd.dawn')).toBeGreaterThan(0);
  // learned skills live on the command card (the selection panel shows no skill row)
  await expect(page.locator('#card [data-act="cast"][data-skill="dawn"]')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('forge: the inventory toolbar salvages and upgrades gear clicked until right click or Esc', async ({ page }) => {
  const errors = await open(page, (s) => page.click(s));
  await ev(
    page,
    `const p = __dbg.groundAt(640, 230, new (__dbg.camera.position.constructor)());
    const a = __dbg.placeBuilding('altar', p.x, p.z, true);
    __dbg.placeBuilding('shop', p.x + 3, p.z, true);
    __dbg.G.wallet[0].gold = 5000;
    __dbg.command({ t: 'train', id: a.id, unit: 'hero' });`,
  );
  await run(page, 20);
  const bow = (q: number) => `{ base: 'bow', q: ${q}, lv: 5, aff: [{ k: 'dmg', v: 8 }] }`;
  await ev(
    page,
    `__dbg.G.hero.items[6] = ${bow(2)}; __dbg.G.hero.items[7] = ${bow(1)}; __dbg.G.hero.items[8] = ${bow(2)};`,
  );
  await frames(page);
  const [h] = await project(page, '__dbg.SOL.filter((s) => s.def.hero).map((s) => [s.x, 1, s.z])');
  await page.mouse.click(...h);
  const slots = page.locator('#inv [data-slot]');
  await page.locator('#inv [data-forge="salvage"]').click();
  await expect(page.locator('#inv [data-forge="salvage"]')).toHaveAttribute('aria-pressed', 'true');
  // the mode stays on: two gears salvaged with one pick of the button
  await slots.nth(6).click();
  await slots.nth(8).click();
  expect(await ev(page, '[__dbg.G.hero.items[6], __dbg.G.hero.items[8]]')).toEqual([null, null]);
  expect(await ev(page, '__dbg.G.mats')).toMatchObject({ scrap: 8 });
  await expect(page.locator('#inv .forge-on')).toHaveText('分解中');
  await slots.nth(7).click({ button: 'right' });
  await expect(page.locator('#inv .forge-on')).toHaveCount(0);
  await page.locator('#inv [data-forge="gearUp"]').click();
  await slots.nth(7).click();
  expect(await ev(page, '__dbg.G.hero.upgrades[__dbg.G.hero.kind][0]')).toBe(1);
  expect(await ev(page, '__dbg.G.mats.scrap')).toBe(6);
  await page.keyboard.press('Escape');
  await expect(page.locator('#inv .forge-on')).toHaveCount(0);
  expect(await ev(page, '__dbg.G.hero.upgrades[__dbg.G.hero.kind][0]')).toBe(1);
  // 一键分解: the backpack's gear up to blue breaks, the purple piece stays
  await ev(page, `__dbg.G.hero.items[9] = ${bow(0)}; __dbg.G.hero.items[10] = ${bow(3)};`);
  await frames(page);
  await page.locator('#inv [data-salvage-bag]').click();
  expect(await ev(page, '[__dbg.G.hero.items[9], __dbg.G.hero.items[10].q]')).toEqual([null, 3]);
  await expect(page.locator('#inv [data-salvage-bag]')).toBeDisabled();
  await expect(page.locator('#sel .stab')).toContainText('材料');
  // a great drop is announced across the screen
  await ev(page, `__dbg.lootAnnounce({ base: 'bow', q: 4, lv: 8, aff: [], leg: 'thunder' })`);
  await expect(page.locator('#loot-banner')).toContainText('雷鸣长弓');
  await expect(page.locator('#loot-flash')).toHaveCount(1);
  await expect(page.locator('#loot-banner')).toHaveCount(0, { timeout: 6000 });
  expect(errors).toEqual([]);
});
