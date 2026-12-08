// Forge rules: salvage gives each quality's materials, upgrades raise the main affix with their odds and costs,
// rerolls swap one non-main affix for a new kind; all only near a shop; saves keep materials and upgrades.
import { expect, test } from 'vitest';
import { command } from './commands.ts';
import { REROLL, SALVAGE, UPGRADE } from './data/forge.ts';
import { Q } from './data/quality.ts';
import { G } from './game-state.ts';
import { type Gear, gearName, gearStats } from './gear.ts';
import { heroRefresh } from './hero.ts';
import { loadGame, saveGame } from './save.ts';
import { stateHash } from './state-hash.ts';
import { withHero } from './test-fixtures.ts';

const sword = (q: number): Gear => ({
  base: 'bow',
  q,
  lv: 5,
  aff: [
    { k: 'dmg', v: 10 },
    { k: 'crit', v: 0.03 },
  ],
});
function give(g: Gear, slot = 0): void {
  G.hero.items[slot] = g;
  heroRefresh();
}

test('salvage: each quality yields its materials; shop items and empty slots are refused', () => {
  withHero();
  for (let q = Q.white; q <= Q.orange; q++) {
    const before = { ...G.mats };
    give(sword(q));
    expect(command({ t: 'salvage', slot: 0 })).toBe('');
    expect(G.hero.items[0]).toBe(null);
    for (const [k, n] of Object.entries(SALVAGE[q]))
      expect(G.mats[k as keyof typeof G.mats] - before[k as keyof typeof G.mats]).toBe(n);
  }
  expect(command({ t: 'salvage', slot: 0 })).toBe('emptySlot');
  G.hero.items[1] = 'sword';
  expect(command({ t: 'salvage', slot: 1 })).toBe('shopNoForge');
});

test('the forge works only near a shop', () => {
  const { hero } = withHero();
  give(sword(Q.blue));
  hero.x += 60;
  expect(command({ t: 'salvage', slot: 0 })).toBe('nearShop');
});

test('upgrades: costs, the main affix rises by step per level, up to max; failures keep the level', () => {
  withHero();
  const g = sword(Q.blue);
  give(g);
  expect(command({ t: 'gearUp', slot: 0 })).toBe('noMats');
  G.mats.scrap = 1000;
  G.mats.dust = 1000;
  let tries = 0;
  while ((g.up ?? 0) < UPGRADE.max && tries++ < 100) expect(command({ t: 'gearUp', slot: 0 })).toBe('');
  expect(g.up).toBe(UPGRADE.max);
  expect(gearStats(g).dmg).toBeCloseTo(10 * (1 + UPGRADE.step * UPGRADE.max));
  expect(gearStats(g).crit).toBe(0.03);
  expect(gearName(g)).toContain(`+${UPGRADE.max}`);
  expect(command({ t: 'gearUp', slot: 0 })).toBe('maxUp');
  const spent = UPGRADE.cost.reduce((n, c) => n + c.scrap, 0);
  expect(1000 - G.mats.scrap).toBeGreaterThanOrEqual(spent);
});

test('an upgrade past +3 may fail: the materials are spent, the level stays', () => {
  withHero();
  G.mats.scrap = 1000;
  G.mats.dust = 1000;
  const ups = Array.from({ length: 30 }, () => {
    const g = { ...sword(Q.blue), up: 3 };
    give(g);
    command({ t: 'gearUp', slot: 0 });
    return g.up;
  });
  expect(ups.every((u) => u === 3 || u === 4)).toBe(true);
  expect(ups.filter((u) => u === 3).length).toBeGreaterThan(0);
  expect(1000 - G.mats.dust).toBe(30 * UPGRADE.cost[3].dust);
});

test('reroll: one non-main affix becomes a kind the item lacks; costs dust', () => {
  withHero();
  const g = sword(Q.blue);
  give(g);
  expect(command({ t: 'reroll', slot: 0 })).toBe('noMats');
  G.mats.dust = REROLL.cost.dust * 3;
  for (let n = 0; n < 3; n++) {
    expect(command({ t: 'reroll', slot: 0 })).toBe('');
    expect(g.aff[0]).toEqual({ k: 'dmg', v: 10 });
    expect(new Set(g.aff.map((a) => a.k)).size).toBe(g.aff.length);
  }
  expect(G.mats.dust).toBe(0);
  give({ ...sword(Q.white), aff: [{ k: 'dmg', v: 5 }] }, 1);
  expect(command({ t: 'reroll', slot: 1 })).toBe('noAffix');
});

test('saves keep materials and upgrades', () => {
  withHero();
  give({ ...sword(Q.purple), up: 3 });
  G.mats.shard = 2;
  const h = stateHash();
  loadGame(structuredClone(saveGame()));
  expect(stateHash()).toBe(h);
  expect(G.mats.shard).toBe(2);
});
