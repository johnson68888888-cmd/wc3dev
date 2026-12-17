// Forge rules: salvage gives each quality's materials, upgrades raise the main affix with their odds and costs,
// rerolls swap one non-main affix for a new kind; the backpack salvages its plain gear at once; all only near a shop;
// saves keep materials and upgrades.
import { expect, test } from 'vitest';
import { REROLL, SALVAGE, SALVAGE_BAG, UPGRADE } from '../data/forge.ts';
import { HERO } from '../data/hero.ts';
import { Q, QUALITY } from '../data/quality.ts';
import { QUEST_KEYS } from '../data/quests.ts';
import { withHero } from '../dev/test-fixtures.ts';
import { heroRefresh } from '../heroes/hero.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { type Gear, gearName, gearStats } from './gear.ts';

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

test('the forge works away from any shop', () => {
  const { hero } = withHero();
  give(sword(Q.blue));
  hero.x += 60;
  expect(command({ t: 'salvage', slot: 0 })).toBe('');
});

test('upgrades: costs, every affix rises by step per level, up to max; failures keep the level', () => {
  withHero();
  const g = sword(Q.blue);
  give(g);
  expect(command({ t: 'gearUp', slot: 0 })).toBe('noMats');
  G.mats.scrap = 1000;
  G.mats.dust = 1000;
  G.mats.essence = 1000;
  let tries = 0;
  while ((G.hero.upgrades[G.hero.kind][0] ?? 0) < UPGRADE.max && tries++ < 100)
    expect(command({ t: 'gearUp', slot: 0 })).toBe('');
  expect(G.hero.upgrades[G.hero.kind][0]).toBe(UPGRADE.max);
  expect(gearStats(g).dmg).toBeCloseTo(10 * (1 + UPGRADE.step * 7) * (1 + UPGRADE.main));
  expect(gearStats(g).crit).toBeCloseTo(0.03 * (1 + UPGRADE.step * 7));
  expect(gearName(g)).toContain('+7');
  expect(command({ t: 'gearUp', slot: 0 })).toBe('maxUp');
  const spent = UPGRADE.cost.reduce((n, c) => n + c.scrap, 0);
  expect(1000 - G.mats.scrap).toBeGreaterThanOrEqual(spent);
});

test('upgrades past +3 succeed reliably at 100% odds without wasting materials', () => {
  withHero();
  G.mats.scrap = 1000;
  G.mats.dust = 1000;
  const g = sword(Q.blue);
  G.hero.upgrades[G.hero.kind][0] = 3;
  give(g);
  expect(command({ t: 'gearUp', slot: 0 })).toBe('');
  expect(G.hero.upgrades[G.hero.kind][0]).toBe(4);
  expect(command({ t: 'gearUp', slot: 0 })).toBe('');
  expect(G.hero.upgrades[G.hero.kind][0]).toBe(5);
  expect(1000 - G.mats.scrap).toBe(UPGRADE.cost[3].scrap + UPGRADE.cost[4].scrap);
  expect(G.mats.dust).toBe(1000);
});

test('reroll: one non-main affix becomes a kind the item lacks; costs dust', () => {
  withHero();
  const g = sword(Q.blue);
  give(g);
  expect(command({ t: 'reroll', slot: 0, index: 1 })).toBe('noMats');
  G.mats.dust = REROLL.cost.dust * 3;
  for (let n = 0; n < 3; n++) {
    expect(command({ t: 'reroll', slot: 0, index: 1 })).toBe('');
    expect(command({ t: 'reroll', slot: 0, pick: 0 })).toBe('');
    expect(g.aff[0]).toEqual({ k: 'dmg', v: 10 });
    expect(new Set(g.aff.map((a) => a.k)).size).toBe(g.aff.length);
  }
  expect(G.mats.dust).toBe(0);
  give({ ...sword(Q.white), aff: [{ k: 'dmg', v: 5 }] }, 1);
  expect(command({ t: 'reroll', slot: 1 })).toBe('noAffix');
});

test('inscription pays once, protects the main affix and keeps its offer over a save', () => {
  withHero();
  const g = sword(Q.orange);
  g.lv = 10;
  g.keep = true;
  give(g);
  const old = structuredClone(g);
  G.mats.dust = 2;
  const reveal = { t: 'reroll', slot: 0, index: 1 } as const;
  expect(command({ ...reveal, index: 0 })).toBeTruthy();
  expect(command(reveal)).toBe('');
  expect(command(reveal)).toBeTruthy();
  const choices = g.ink?.choices ?? [];
  expect(new Set(choices.map((a) => a.k)).size).toBe(3);
  for (const a of choices) {
    expect(g.aff.some((b) => b.k === a.k)).toBe(false);
    expect(a.t).toBeLessThanOrEqual(QUALITY[g.q].tier);
  }
  const h = stateHash();
  loadGame(saveGame());
  expect(stateHash()).toBe(h);
  expect(command({ t: 'reroll', slot: 0, pick: 3 })).toBeTruthy();
  expect(command({ t: 'reroll', slot: 0, pick: -1 })).toBe('');
  expect(G.mats.dust).toBe(1);
  expect(G.hero.items[0]).toEqual(old);
});

test('saves keep materials and upgrades', () => {
  withHero();
  give(sword(Q.purple));
  G.hero.upgrades[G.hero.kind][0] = 3;
  G.mats.essence = 2;
  const h = stateHash();
  loadGame(structuredClone(saveGame()));
  expect(stateHash()).toBe(h);
  expect(G.mats.essence).toBe(2);
});

test('one-click salvage: backpack gear up to blue breaks; worn, purple, cursed, quest, locked, soul stay', () => {
  withHero();
  const bag = HERO.slots;
  const keep = {
    worn: sword(Q.white),
    purple: sword(Q.purple),
    quest: { ...sword(Q.green), quest: QUEST_KEYS[0] },
    cursed: { ...sword(Q.green), curse: 'bleed' } as Gear,
    locked: { ...sword(Q.blue), keep: true },
    box: { ...sword(Q.blue), ate: [] },
  };
  G.hero.items[0] = keep.worn;
  G.hero.items[bag] = sword(Q.white);
  G.hero.items[bag + 1] = sword(Q.blue);
  G.hero.items[bag + 2] = keep.quest;
  G.hero.items[bag + 3] = keep.cursed;
  G.hero.items[bag + 4] = keep.locked;
  G.hero.items[bag + 5] = keep.box;
  heroRefresh();
  const before = { ...G.mats };
  expect(command({ t: 'salvageBag', q: SALVAGE_BAG.maxQ })).toBe('');
  expect(G.hero.items.slice(bag, bag + 6)).toEqual([null, null, keep.quest, keep.cursed, keep.locked, keep.box]);
  expect(G.hero.items[0]).toBe(keep.worn);
  expect(G.mats.scrap - before.scrap).toBe(SALVAGE[Q.white].scrap + SALVAGE[Q.blue].scrap);
  expect([0, 1]).toContain(G.mats.dust - before.dust);
  G.hero.items[bag] = keep.purple;
  expect(command({ t: 'salvageBag', q: SALVAGE_BAG.maxQ })).toBe('noBagSalvage');
  expect(command({ t: 'salvageBag', q: SALVAGE_BAG.topQ + 1 })).toBe('noChoice');
  expect(command({ t: 'salvageBag', q: SALVAGE_BAG.topQ })).toBe('');
  expect(G.hero.items[bag]).toBeNull();
});
