// Scenes of the interface review shots (ui-shots.spec.ts): a group, the hero with gear and statuses, a manned tower,
// the shop and the wave warning, staged through __dbg on a running match.
import type { Page } from '@playwright/test';
import { nextFrames } from '../../../e2e-utils.ts';
import { HUD } from '../src/data/view.ts';
import { ev } from './view.ts';

/** Selects what `pick` (a JS expression of soldiers or buildings, run in the page) returns. */
export const pickOnly = (page: Page, pick: string, buildings = false): Promise<void> =>
  ev(
    page,
    `{ const d = __dbg; d.sel.units.clear(); d.sel.bs.clear(); d.sel.z = null;
      for (const x of ${pick}) d.sel.${buildings ? 'bs' : 'units'}.add(x); }`,
  );

/** Selects what `pick` returns (pickOnly) and redraws the HUD. */
export async function select(page: Page, pick: string, buildings = false): Promise<void> {
  await pickOnly(page, pick, buildings);
  const hint = page.locator('#hint button');
  if (await hint.isVisible()) await hint.click();
  // rest the pointer on the minimap: no hover tip, no edge scroll
  const mini = await page.locator('#mini').boundingBox();
  if (mini) await page.mouse.move(mini.x + mini.width / 2, mini.y + mini.height / 2);
  await ev(page, `__dbg.hudUpdate(${HUD.refreshS})`);
  await nextFrames(page, 2);
}

/** The camp scene: a mixed company, the hero with gear and statuses, a tower manned by a ranger, a shop beside it.
 *  Left running at speed 1. */
export const camp = (page: Page): Promise<void> =>
  ev(
    page,
    `{ const d = __dbg;
      d.camFocus(0, 6); d.CAM.tdist = 34; d.CAM.dist = 34;
      const kinds = ['ranger', 'ranger', 'ranger', 'ranger', 'ranger', 'ranger', 'sniper', 'sniper', 'sniper',
        'guardsman', 'guardsman', 'firebearer'];
      kinds.forEach((k, i) => d.uSpawn(k, -6 + (i % 6) * 1.6, 9 + Math.floor(i / 6) * 1.6));
      const h = d.uSpawn('hero', 2, 4); d.heroSpawned(h); d.cheat('levelup 5');
      const tower = d.placeBuilding('tower', 7, 7, true);
      d.placeBuilding('shop', -4, 3, true);
      d.G.wallet[0].gold = 1286; d.G.wallet[0].wood = 412;
      const it = d.G.hero.items;
      it[0] = { base: 'bow', q: 3, lv: 7, aff: [{ k: 'crit', v: 0.065 }, { k: 'rate', v: 0.11 }] };
      it[5] = { base: 'ring', q: 2, lv: 5, aff: [{ k: 'dmg', v: 6 }] };
      it[6] = { base: 'helm', q: 1, lv: 4, aff: [{ k: 'hp', v: 30 }] };
      it[12] = 'potion'; d.G.hero.counts[12] = 3;
      const st = d.G.hero.st, full = d.G.hero.stFull;
      for (const k of Object.keys(st)) { if (k === 'ward' || k === 'bulwark') { st[k] = 8; full[k] = 12; } }
      d.G.buffs.haste = 21; d.G.buffs.hasteFull = 30;
      const ranger = d.uSpawn('ranger', 9, 9);
      d.command({ t: 'garrison', ids: [ranger.id], id: tower.id });
      d.setSpeed(1); }`,
  );

/** Pause after four seconds of simulated time, even on a slow browser. */
export async function stage(page: Page): Promise<void> {
  await camp(page);
  const until = await ev<number>(page, '__dbg.setSpeed(3); __dbg.G.time + 4');
  await page.waitForFunction(`__dbg.G.time >= ${until}`, null, { timeout: 30_000 });
  await ev(page, '__dbg.setSpeed(0)');
}

/** E.nightFall in src/sim/events.ts */
const NIGHT_FALL = 38;

/** Night falls before wave 7: the game's warning, caught at full strength. */
export async function waveWarning(page: Page): Promise<void> {
  await ev(page, `__dbg.G.wave = 6; __dbg.EV.emit(${NIGHT_FALL}, 0, 0, 0, 7)`);
  await nextFrames(page, 4);
  const hint = page.locator('#hint button');
  if (await hint.isVisible()) await hint.click();
  await page.waitForTimeout(1200);
}

/** Every kind of selection the console shows: name, the units or buildings picked, whether they are buildings. */
export const PICKS: readonly [string, string, boolean][] = [
  ['none', '[]', false],
  ['group', '__dbg.SOL.filter((s) => s.alive && !s.def.hero && !s.inside).slice(-12)', false],
  ['soldier', "__dbg.SOL.filter((s) => s.alive && s.def.key === 'sniper').slice(0, 1)", false],
  ['hero', '[__dbg.heroUnit()]', false],
  ['cc', "__dbg.BLD.filter((b) => b.alive && b.def.key === 'cc').slice(0, 1)", true],
  ['tower', "__dbg.BLD.filter((b) => b.alive && b.def.key === 'tower')", true],
  ['shop', "__dbg.BLD.filter((b) => b.alive && b.def.key === 'shop')", true],
  ['buildings', "__dbg.BLD.filter((b) => b.alive && (b.def.key === 'tower' || b.def.key === 'shop'))", true],
];
