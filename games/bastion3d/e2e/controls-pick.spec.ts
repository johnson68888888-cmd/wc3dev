// Clicks land on the body drawn under the pointer: along the whole length of a beast, at any zoom, in a crowd.
import { expect, type Page, test } from '@playwright/test';
import { LORD_RANK } from '../src/data/lords.ts';
import { ZTYPE } from '../src/data/zombies.ts';
import { ev, frames, open, type Pt, project, settle } from './view.ts';

/** Puts a beast of `rank` at (x, z) facing `yaw` in place of everybody else; the match stays paused. */
const beast = (page: Page, rank: number, x: number, z: number, yaw: number) =>
  ev(
    page,
    `(() => { const { Z } = __dbg; Z.n = 0; __dbg.zSpawn(${ZTYPE.fat}, ${x}, ${z}, false);
      Z.rank[0] = ${rank}; Z.yaw[0] = Z.pyaw[0] = ${yaw}; })()`,
  );
const picked = (page: Page) => ev<number | null>(page, '__dbg.sel.z ? __dbg.sel.z.row : null');
async function zoom(page: Page, dist: number): Promise<void> {
  await ev(page, `__dbg.CAM.tdist = ${dist}`);
  await settle(page);
}
async function clickOn(page: Page, p: Pt): Promise<void> {
  await ev(page, '__dbg.sel.units.clear(), __dbg.sel.bs.clear(), void (__dbg.sel.z = null)');
  await page.mouse.click(...p);
  await frames(page);
}

const STAG = LORD_RANK.stag;
const RANGER = '__dbg.SOL.find((s) => s.alive)';

test('a long beast is picked from its head to its rump, close by and from afar', async ({ page }) => {
  const errors = await open(page, (s) => page.click(s));
  await ev(page, '__dbg.camFocus(14, 4)');
  for (const dist of [22, 40, 60])
    for (const yaw of [0, 1.6, -2.3]) {
      await beast(page, STAG, 14, 4, yaw);
      await zoom(page, dist);
      const [si, co] = [Math.sin(yaw), Math.cos(yaw)];
      const at = (f: number, up: number) => `[${14 + si * f}, ${up}, ${4 + co * f}]`;
      const spots = await project(page, `[${at(0, 3)}, ${at(2.3, 4.5)}, ${at(-2.2, 3)}, ${at(-2, 1.2)}]`);
      for (const [k, spot] of spots.entries()) {
        await clickOn(page, spot);
        expect(await picked(page), `zoom ${dist}, facing ${yaw}, spot ${k}`).toBe(0);
      }
      const [beside] = await project(page, `[[${14 - co * 6}, 0, ${4 + si * 6}]]`);
      await clickOn(page, beside);
      expect(await picked(page), `beside him at ${dist}`).toBe(null);
    }
  expect(errors).toEqual([]);
});

test('friend and foe side by side: the click takes the one it rests on', async ({ page }) => {
  const errors = await open(page, (s) => page.click(s));
  await beast(page, 0, 0, 0, 0);
  await ev(
    page,
    `(() => { const s = ${RANGER}; const { Z } = __dbg; Z.type[0] = ${ZTYPE.walker}; Z.sc[0] = 1.1;
      s.x = s.px = 10; s.z = s.pz = 6; Z.x[0] = Z.px[0] = 11.4; Z.z[0] = Z.pz[0] = 6; __dbg.camFocus(10, 6); })()`,
  );
  for (const dist of [18, 40]) {
    await zoom(page, dist);
    const [friend, foe] = await project(page, '[[10, 1, 6], [11.4, 1, 6]]');
    await clickOn(page, foe);
    expect(await picked(page)).toBe(0);
    await clickOn(page, friend);
    expect(await picked(page)).toBe(null);
    expect(await ev(page, `__dbg.sel.units.has(${RANGER})`)).toBe(true);
  }
  // a hand that slips a little still clicks, and a box with none of ours in it takes the foe
  const [foe] = await project(page, '[[11.4, 1, 6]]');
  for (const slip of [10, 60]) {
    await ev(page, 'void (__dbg.sel.z = null)');
    await page.mouse.move(foe[0] - slip / 2 + 5, foe[1] - slip / 2 + 5);
    await page.mouse.down();
    await page.mouse.move(foe[0] + slip / 2, foe[1] + slip / 2, { steps: 4 });
    await page.mouse.up();
    expect(await picked(page), `slip of ${slip} px`).toBe(0);
  }
  // head and feet count as well as the chest
  await zoom(page, 18);
  for (const p of await project(page, '[[10, 1.8, 6], [10, 0.15, 6]]')) {
    await clickOn(page, p);
    expect(await ev(page, `__dbg.sel.units.has(${RANGER})`)).toBe(true);
  }
  expect(errors).toEqual([]);
});
