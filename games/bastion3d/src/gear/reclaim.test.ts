// Ground loot recycling: auto-salvage as gear falls, dropCap eviction pays salvage, the dawn reclaim of low gear,
// the hero taking the good gear around it; every path is a command and stays replay- and hash-safe.
import { expect, test } from 'vitest';
import { SALVAGE } from '../data/forge.ts';
import { LOOT } from '../data/loot.ts';
import { Q } from '../data/quality.ts';
import { QUEST_KEYS } from '../data/quests.ts';
import { SET_KEYS } from '../data/sets.ts';
import { freshGame, withHero } from '../dev/test-fixtures.ts';
import { stateHash } from '../save/state-hash.ts';
import { command } from '../sim/commands.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import { type Gear, rollGear } from './gear.ts';
import { dropGear, lootRoll } from './loot.ts';
import { autoMelts, MELT, reclaimCount } from './reclaim.ts';

const gear = (q: number): Gear => rollGear(q, 1, SR.loot);
const scrap = (): number => G.mats.scrap;
const melts = (how: number): number => {
  let n = 0;
  for (let i = 0; i < EV.n; i++) if (EV.kind[i] === E.lootMelt && EV.id[i] === how) n++;
  return n;
};

test('the auto-salvage choice is a command: bounded, hashed, and off by default', () => {
  freshGame();
  expect(G.loot.auto).toBe(-1);
  const h = stateHash();
  expect(command({ t: 'lootAuto', q: LOOT.autoMax + 1 })).not.toBe('');
  expect(command({ t: 'lootAuto', q: 0.5 })).not.toBe('');
  expect(command({ t: 'lootAuto', q: Q.green })).toBe('');
  expect(G.loot.auto).toBe(Q.green);
  expect(stateHash()).not.toBe(h);
});

test('auto-salvage melts gear at or below the choice as it falls; special gear and better gear still land', () => {
  freshGame();
  command({ t: 'lootAuto', q: Q.green });
  expect(autoMelts(gear(Q.white))).toBe(true);
  expect(autoMelts(gear(Q.green))).toBe(true);
  expect(autoMelts(gear(Q.blue))).toBe(false);
  expect(autoMelts({ ...gear(Q.green), set: SET_KEYS[0] })).toBe(false);
  expect(autoMelts({ ...gear(Q.white), quest: QUEST_KEYS[0] })).toBe(false);
  EV.clear();
  const before = scrap();
  for (let i = 0; i < 300; i++) lootRoll('camp', 0, 0);
  for (const d of G.loot.drops) expect(d.gear.q > Q.green || autoMelts(d.gear) === false).toBe(true);
  expect(melts(MELT.auto)).toBeGreaterThan(0);
  expect(scrap()).toBeGreaterThan(before);
});

test('a drop pushed out by dropCap pays its full salvage yield', () => {
  freshGame();
  dropGear(gear(Q.white), 0, 0);
  for (let i = 1; i < LOOT.dropCap; i++) dropGear(gear(Q.orange), 0, 0);
  EV.clear();
  const before = scrap();
  dropGear(gear(Q.orange), 0, 0);
  expect(G.loot.drops.length).toBe(LOOT.dropCap);
  expect(scrap() - before).toBe(SALVAGE[Q.white].scrap);
  expect(melts(MELT.evict)).toBe(1);
});

test('the reclaim runs by day only, melts low gear and leaves good, special and fresh put-down gear', () => {
  freshGame();
  dropGear(gear(Q.white), 0, 0);
  dropGear(gear(Q.blue), 1, 0);
  dropGear(gear(Q.purple), 2, 0);
  dropGear({ ...gear(Q.green), set: SET_KEYS[0] }, 3, 0);
  dropGear(gear(Q.green), 4, 0, true);
  expect(reclaimCount()).toBe(2);
  G.night = true;
  expect(command({ t: 'reclaim' })).not.toBe('');
  G.night = false;
  const before = scrap();
  expect(command({ t: 'reclaim' })).toBe('');
  expect(scrap() - before).toBe(SALVAGE[Q.white].scrap + SALVAGE[Q.blue].scrap);
  expect(G.loot.drops.map((d) => d.gear.q).sort()).toEqual([Q.green, Q.green, Q.purple]);
  expect(command({ t: 'reclaim' })).not.toBe('');
  G.time += LOOT.lockT;
  expect(reclaimCount()).toBe(1);
});

test('the hero takes the gear around it at or above a quality, best first, within LOOT.areaR', () => {
  const { hero } = withHero();
  expect(command({ t: 'pickArea', min: Q.blue })).not.toBe('');
  dropGear(gear(Q.white), hero.x, hero.z);
  dropGear(gear(Q.blue), hero.x + 1, hero.z);
  dropGear(gear(Q.purple), hero.x, hero.z + 2);
  dropGear(gear(Q.orange), hero.x + LOOT.areaR + 2, hero.z);
  expect(command({ t: 'pickArea', min: -1 })).not.toBe('');
  expect(command({ t: 'pickArea', min: Q.blue })).toBe('');
  expect(G.loot.drops.map((d) => d.gear.q).sort()).toEqual([Q.white, Q.orange]);
  const held = G.hero.items.filter((it) => it && typeof it === 'object') as Gear[];
  expect(held.map((g) => g.q).sort()).toEqual([Q.blue, Q.purple]);
  expect(command({ t: 'pickArea', min: Q.blue })).not.toBe('');
});
