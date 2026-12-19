// Playwright: gear lying at the hero's feet is picked up; the inventory slot shows its quality and its item tip;
// Ctrl+click puts it down again.
import { expect, type Page, test } from '@playwright/test';
import { ev, frames, open, project } from './view.ts';

/** Runs the sim for `s` seconds without drawing. */
const run = (page: Page, s: number): Promise<void> =>
  ev(page, `{ const d = __dbg; for (let i = 0; i < ${s} * d.SIM_HZ; i++) d.simStep(1 / d.SIM_HZ); }`);

test('gear: picked up at the hero feet, quality on its slot, put down with Ctrl+click', async ({ page }) => {
  const errors = await open(page, (s) => page.click(s));
  await ev(
    page,
    `const d = __dbg;
    const p = d.groundAt(640, 360, new (d.camera.position.constructor)());
    d.uSpawn('hero', p.x, p.z);
    d.G.hero.slot = d.SOL.length - 1;
    d.G.loot.drops.push({ id: 1, x: p.x, z: p.z, t: d.G.time, lock: false,
      gear: { base: 'ring', q: 3, lv: 5, aff: [{ k: 'dmg', v: 6 }, { k: 'crit', v: 0.04 }] } });`,
  );
  await run(page, 0.2);
  expect(await ev(page, '__dbg.G.loot.drops.length')).toBe(1); // never auto-picked up
  await ev(page, `__dbg.command({ t: 'pickup', drop: 1 });`);
  await run(page, 0.2);
  await frames(page);
  expect(await ev(page, '__dbg.G.loot.drops.length')).toBe(0);
  const [h] = await project(page, '__dbg.SOL.filter((s) => s.def.hero).map((s) => [s.x, 1, s.z])');
  await page.mouse.click(...h);
  const slot = page.locator('#inv [data-slot="5"]');
  await expect(slot).toHaveAttribute('data-q', '3');
  await slot.hover();
  await expect(page.locator('#tip .itip')).toContainText(/史诗戒指.*攻击 \+6.*暴击率 \+4%/);
  await slot.click({ modifiers: ['Control'] });
  await run(page, 0.5);
  expect(await ev(page, '__dbg.G.loot.drops.length')).toBe(1);
  expect(await ev(page, '__dbg.G.hero.items[5]')).toBe(null);
  expect(errors).toEqual([]);
});

test('a new match with as many runes as the last one moves their light pillars', async ({ page }) => {
  const errors = await open(page, (s) => page.click(s));
  // pillars, rings and gems standing at exactly (x, z)
  const layersAt = (x: number, z: number) =>
    ev<number>(
      page,
      `(()=>{
    let n=0;
    __dbg.scene.traverseVisible(m=>{
      const a=m.isInstancedMesh && m.instanceMatrix.array;
      if(a && a[12]===${x} && a[14]===${z}) n++;
    });
    return n;
  })()`,
    );
  for (const [x, z] of [
    [10.5, 12.5],
    [-14.5, 9.5],
  ] as const) {
    await ev(page, `{ __dbg.setSpeed(0); __dbg.G.runes = [{ id: 1, kind: 'haste', x: ${x}, z: ${z} }]; }`);
    await frames(page);
    expect(await layersAt(x, z)).toBe(5);
  }
  expect(errors).toEqual([]);
});
