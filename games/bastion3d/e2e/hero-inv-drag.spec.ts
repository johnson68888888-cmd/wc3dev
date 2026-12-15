// Playwright: inventory drag and drop: slot to slot moves (gear only where it fits), onto the ground drops gear, onto
// the card sells at a shop nearby, Escape or a right click cancels.
import { expect, type Locator, type Page, test } from '@playwright/test';
import { ev, frames, open, project } from './view.ts';

/** The trinket slot, a backpack slot and the consumable bar's first and last slots. */
const [RING, BAG, P1, P3] = [5, 6, 12, 14];
/** The four slots this test uses, in that order. */
const used = (page: Page): Promise<unknown[]> => ev(page, `[${[RING, BAG, P1, P3]}].map((i) => __dbg.G.hero.items[i])`);

/** Press on `from`, move through `to`'s centre and leave the button down there. */
async function dragTo(page: Page, from: Locator, to: { x: number; y: number }): Promise<void> {
  const b = (await from.boundingBox()) as { x: number; y: number; width: number; height: number };
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 + 12, b.y + b.height / 2 - 12, { steps: 3 });
  await page.mouse.move(to.x, to.y, { steps: 5 });
}
const centre = async (l: Locator): Promise<{ x: number; y: number }> => {
  const b = (await l.boundingBox()) as { x: number; y: number; width: number; height: number };
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};

test('inventory drag: move between slots, drop on the ground, sell on the card, cancel', async ({ page }) => {
  const errors = await open(page, (s) => page.click(s));
  await ev(
    page,
    `const d = __dbg;
    const p = d.groundAt(640, 300, new (d.camera.position.constructor)());
    d.placeBuilding('shop', p.x + 3, p.z, true);
    d.uSpawn('hero', p.x, p.z);
    d.G.hero.slot = d.SOL.length - 1;
    d.G.hero.items[${P1}] = 'potion';
    d.G.hero.counts[${P1}] = 1;
    d.G.hero.items[${RING}] = { base: 'ring', q: 3, lv: 5, aff: [{ k: 'dmg', v: 6 }] };`,
  );
  await frames(page);
  const [h] = await project(page, '__dbg.SOL.filter((s) => s.def.hero).map((s) => [s.x, 1, s.z])');
  await page.mouse.click(...h);
  const slot = (i: number): Locator => page.locator(`#inv [data-slot="${i}"]`);
  await expect(slot(P1)).toHaveAttribute('data-item', /.+/);
  const gear = await ev(page, `__dbg.G.hero.items[${RING}]`);

  await dragTo(page, slot(P1), await centre(slot(P3)));
  await expect(page.locator('.inv-ghost')).toHaveCount(1);
  await page.mouse.up();
  await expect(page.locator('.inv-ghost')).toHaveCount(0);
  expect(await used(page)).toEqual([gear, null, null, 'potion']);

  await dragTo(page, slot(RING), await centre(slot(BAG))); // worn into the backpack
  await page.mouse.up();
  expect(await used(page)).toEqual([null, gear, null, 'potion']);
  await dragTo(page, slot(BAG), await centre(slot(P1))); // gear never goes onto the consumable bar
  await page.mouse.up();
  expect(await used(page)).toEqual([null, gear, null, 'potion']);

  await dragTo(page, slot(P3), await centre(slot(P1)));
  await page.keyboard.press('Escape'); // cancel
  await page.mouse.up();
  await dragTo(page, slot(P3), await centre(slot(P1)));
  await page.mouse.click(300, 200, { button: 'right' });
  await page.mouse.up();
  expect(await used(page)).toEqual([null, gear, null, 'potion']);
  expect(await ev(page, '__dbg.G.loot.drops.length')).toBe(0);

  await dragTo(page, slot(BAG), { x: 300, y: 200 }); // onto the ground
  await page.mouse.up();
  expect(await used(page)).toEqual([null, null, null, 'potion']);
  expect(await ev(page, '__dbg.G.loot.drops.length')).toBe(1);

  const gold = await ev<number>(page, '__dbg.G.wallet[0].gold');
  await dragTo(page, slot(P3), await centre(page.locator('#card')));
  await page.mouse.up();
  expect(await used(page)).toEqual([null, null, null, null]);
  expect(await ev<number>(page, '__dbg.G.wallet[0].gold')).toBeGreaterThan(gold);
  expect(errors).toEqual([]);
});
