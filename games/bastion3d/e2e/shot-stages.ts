// What the close material shots of `npm run shots` show (shot-scenes.ts), staged through __dbg on a running match:
// buildings of every level, half built and damaged, camps, and the heroes' awakened strikes.

import type { Page } from '@playwright/test';
import { stepFrames } from '../../../scripts/page-clock.ts';
import { BDEF, type BuildingDef } from '../src/data/buildings.ts';
import { ownShow } from '../src/data/def-shape.ts';
import { UPGRADE } from '../src/data/forge.ts';
import { COLONY_KEYS } from '../src/data/horde-sites.ts';
import { MELEE_WEAPON } from '../src/data/items.ts';
import { Q } from '../src/data/quality.ts';
import { UPG } from '../src/data/upgrades.ts';
import { ev } from './view.ts';

/** The awakened heroes and the weapon each strikes with. */
export const HERO_WEAPONS = { hero: 'bow', ...MELEE_WEAPON } as const;

const ROW = 8;
const STEP = 4.5;
/** `[key, level]` laid out in rows behind the keep; the keep itself stands at the origin. */
function rows(list: [string, number][]): string {
  // The two recruitment buildings are wider than the grid. Give them the open space beside the keep.
  let i = 0;
  const at = list.map(([key, lv]) => {
    if (key === 'lordAltar' || key === 'mercenaryCamp') return [key, lv, key === 'lordAltar' ? 9 : -9, 0];
    const slot = i++;
    return [key, lv, ((slot % ROW) - (ROW - 1) / 2) * STEP, 8 + Math.floor(slot / ROW) * STEP];
  });
  return JSON.stringify(at);
}
const keys = Object.keys(BDEF).filter((k) => k !== 'cc') as (keyof typeof BDEF)[];
const levels = keys.flatMap((k) =>
  Array.from({ length: 1 + (UPG[k]?.length ?? 0) }, (_, i): [string, number] => [k, i + 1]),
);

/** Every building at every level, the keep at its highest. */
export const everyBuilding = (page: Page): Promise<void> =>
  ev(
    page,
    `{ const d = __dbg;
      for (const [k, lv, x, z] of ${rows(levels)}) {
        const b = d.placeBuilding(k, x, z, true);
        b.seen = true; // the horde's show once scouted
        if (lv > 1) d.setLevel(b, lv);
      }
      d.setLevel(d.BLD[0], ${1 + (UPG.cc?.length ?? 0)}); }`,
  );

// Warm lazy colony geometry outside the measured match so its first frame is independent of GPU load.
export async function warmColony(page: Page): Promise<void> {
  await ev(page, '__dbg.setSpeed(0)');
  await everyBuilding(page);
  const needed = COLONY_KEYS.filter((k) => k !== 'D01');
  // Keep the number of frames fixed even on a fast GPU. The water and cloth clocks share this scene.
  await stepFrames(page, 240);
  const names = await ev<string[]>(page, '__dbg.scene.children.flatMap(g=>g.children.map(c=>c.name).filter(Boolean))');
  const missing = needed.filter((k) => !names.includes(k));
  if (missing.length) throw Error(`Missing colony models ${missing.join(', ')}`);
  await ev(page, '__dbg.GU.uTime.value = 0; __dbg.wind.reset(1, "clear")');
}

// a gate is cut into a finished wall: it has no site; machines, spires and calamity nests have models only on their own
// maps
const noSite = (k: keyof typeof BDEF): boolean => {
  const d: BuildingDef = BDEF[k];
  return k === 'gate' || ownShow(d);
};
const started = keys.filter((k) => !noSite(k)).map((k): [string, number] => [k, 1]);

/** Every building half built (cut shells), and the three camps held and cleared in front. */
export const sitesAndCamps = (page: Page): Promise<void> =>
  ev(
    page,
    `{ const d = __dbg;
      for (const [k, , x, z] of ${rows(started)})
        Object.assign(d.placeBuilding(k, x, z, false), { prog: 0.5, seen: true });
      d.G.camps = [0, 1, 2, 3, 4, 5].map((i) => ({ x: i * 6 - 15, z: 23, tier: i % 3, left: i < 3 ? 1 : 0 })); }`,
  );

/** Every building badly damaged: cracked walls, smoke and fire. */
export const wornBuildings = (page: Page): Promise<void> =>
  ev(
    page,
    `for (const [k, , x, z] of ${rows(keys.map((k) => [k, 1]))}) {
      const b = __dbg.placeBuilding(k, x, z, true);
      b.seen = true;
      b.hp = b.mhp * 0.3;
    }`,
  );

/** The four heroes with awakened weapons and full upgrades; `kind` leads and strikes the zombies before it. */
export const awakenedStrike = (page: Page, kind: string, weapon: string): Promise<void> =>
  ev(
    page,
    `{ const d = __dbg;
      for (const levels of Object.values(d.G.hero.upgrades)) levels.fill(${UPGRADE.max});
      d.heroSpawned(d.uSpawn('${kind}', 0, 8));
      d.G.hero.items[0] = { base: '${weapon}', q: ${Q.purple}, lv: 8, aff: [] };
      ['hero', 'iron', 'blademaster', 'lichking', 'ghoul', 'priest'].forEach((k, i) => d.uSpawn(k, i * 2 - 5, 6));
      for (let i = 0; i < 24; i++) {
        const j = d.zSpawn(i % 3, (i % 8) - 3.5, 10 + Math.floor(i / 8) * 1.5, true);
        d.Z.stun[j] = d.Z.stunFull[j] = 30;
        d.Z.hp[j] = d.Z.mhp[j] = 50000;
      }
      d.setSpeed(1); }`,
  );

/** Match seconds from the seal until all five calamities are out of their nests. */
const CALAMITIES_S = 20;
/** Breaks the seal, waits until the five are out and looks at the first of them, paused. */
export async function calamitiesOut(page: Page): Promise<void> {
  await ev(page, '__dbg.cheat("seal 12")');
  // their files are fetched only now
  await page.waitForLoadState('networkidle');
  await ev(page, '__dbg.setSpeed(1)');
  await stepFrames(page, CALAMITIES_S * 60);
  await ev(page, "__dbg.setSpeed(0); document.querySelector('#fiendbars button')?.click()");
  await stepFrames(page, 90);
}
