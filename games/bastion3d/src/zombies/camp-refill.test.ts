// Complete guard formations, dawn eligibility, persistence and the first-clear reward boundary.

import { expect, test } from 'vitest';
import { CAMPS } from '../data/camps.ts';
import { BROOD_STATS } from '../data/foe-stats.ts';
import { DEFAULT_MAP } from '../data/map.ts';
import { MAP_PRESETS } from '../data/map-presets.ts';
import { ZRANK } from '../data/zombies.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { CAMP_F, HUMAN, terrBit } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import { SOL } from '../units/units.ts';
import { nightStep } from '../weather/night.ts';
import { foundBaseAt } from '../world/found-base.ts';
import { blockedAt, CAMP, CELL, cellIdx, gBlock, terrData } from '../world/grid.ts';
import { fillCamp } from './camp-guards.ts';
import { waveHp } from './wave-growth.ts';
import { zKill } from './zombie-damage.ts';
import { MAXZ, Z, ZSTATE } from './zombies.ts';

const every = CAMPS.refill.nights;
const rows = (k: number): number[] =>
  Array.from({ length: Z.n }, (_, i) => i).filter((i) => Z.camp[i] === k + 1 && Z.state[i] !== ZSTATE.dying);
/** The first drawn camp: the packs of the map's neutral domain stand before it. */
const K = 2;
function clear(k: number): void {
  for (const i of rows(k)) zKill(i);
  expect(G.camps[k].left).toBe(0);
}

function dawn(n: number): void {
  G.time += 100;
  G.wave = G.nightWave = n;
  G.night = true;
  G.dawnAt = G.time;
  nightStep();
}

test('blocked rolls take the nearest available cells and never drop guards', () => {
  freshGame(true);
  const x = 9.5;
  const z = 5.5;
  Object.assign(G.camps[0], { x, z, left: 0 });
  const target = cellIdx(x + CAMPS.radius / 2, z);
  gBlock[target] = CELL.tree;
  fillCamp(0, 0, () => 0, false);
  gBlock[target] = CELL.free;
  expect(rows(0)).toHaveLength(1 + CAMPS.tiers[0].guards.length);
  expect(Math.hypot(Z.x[1] - (x + 1), Z.z[1] - z)).toBe(1);
  expect(new Set(rows(0).map((i) => cellIdx(Z.x[i], Z.z[i]))).size).toBe(Z.n);
  expect(rows(0).every((i) => cellIdx(Z.x[i], Z.z[i]) !== target)).toBe(true);
});

test('a hidden random camp steps up at even dawn, stays at the last tier and never doubles up', () => {
  newGame(1);
  const k = G.camps.findIndex((c) => c.tier === 0 && !c.wild);
  clear(k);
  dawn(every - 1);
  expect(G.camps[k].left).toBe(0);
  const before = saveGame();
  dawn(every);
  const hash = stateHash();
  loadGame(before);
  dawn(every);
  expect(stateHash()).toBe(hash);
  const c = G.camps[k];
  const T = CAMPS.tiers[1];
  expect(c).toMatchObject({ tier: 1, left: T.guards.length + 1, refilledAt: G.time });
  const guards = rows(k);
  expect(guards.map((i) => Z.type[i])).toEqual([T.leader, ...T.guards]);
  expect(Z.rank[guards[0]]).toBe(ZRANK.leader);
  // A refilled camp grows with the wave under way, like every hostile unit (wave-growth.ts).
  expect(Z.mhp[guards[0]]).toBeCloseTo(BROOD_STATS[c.tier].hp * waveHp(G.wave));
  for (const i of guards) {
    expect(Z.state[i]).toBe(ZSTATE.dormant);
    expect(Z.f[i]).toBe(CAMP_F);
    expect(blockedAt(Z.x[i], Z.z[i])).toBe(false);
  }
  c.refilledAt++;
  expect(stateHash()).not.toBe(hash);
  c.refilledAt--;
  c.tier++;
  expect(stateHash()).not.toBe(hash);
  c.tier--;
  dawn(every * 2);
  expect(rows(k)).toEqual(guards);
  for (const n of [3, 4]) {
    clear(k);
    dawn(every * n);
    expect(c.tier).toBe(CAMPS.tiers.length - 1);
    expect(c.left).toBe(CAMPS.tiers[c.tier].guards.length + 1);
  }
});

test('a saved refill pays reduced gold once, no kill or clear XP, rune, gear or loot roll', () => {
  newGame(1);
  clear(K);
  dawn(every);
  loadGame(saveGame());
  const c = G.camps[K];
  expect(c.left).toBeGreaterThan(0);
  Object.assign(G.hero, { slot: 0, x: c.x, z: c.z });
  const xp = G.hero.xp;
  const gold = wallet(HUMAN).gold;
  const runes = structuredClone(G.runes);
  const loot = structuredClone(G.loot);
  const seed = SR.loot.state;
  clear(K);
  expect(wallet(HUMAN).gold - gold).toBe(CAMPS.tiers[c.tier].gold * CAMPS.refill.gold);
  expect(G.hero.xp).toBe(xp);
  expect(G.runes).toEqual(runes);
  expect(G.loot).toEqual(loot);
  expect(SR.loot.state).toBe(seed);
});

test('daylight sight, player territory, an occupied centre or a full store defer a refill', () => {
  newGame(1);
  const [seen, held, blocked] = G.camps.slice(K);
  for (let i = K; i < K + 3; i++) clear(i);
  SOL[0].x = seen.x;
  SOL[0].z = seen.z;
  const cell = cellIdx(held.x, held.z);
  terrData[cell] |= terrBit(HUMAN);
  const centre = cellIdx(blocked.x, blocked.z);
  gBlock[centre] = CELL.tree;
  dawn(every);
  expect([seen.left, held.left, blocked.left]).toEqual([0, 0, 0]);
  gBlock[centre] = CELL.free;
  terrData[cell] = terrBit(CAMP_F);
  const n = Z.n;
  Z.n = MAXZ - 1;
  dawn(every * 2);
  expect(held.left).toBe(0);
  expect(Z.n).toBe(MAXZ - 1);
  Z.n = n;
  dawn(every * 3);
  expect(held.left).toBeGreaterThan(0);
  expect(blocked.left).toBeGreaterThan(0);
});

test('one guard inside the territory boundary defers the whole formation', () => {
  newGame(1);
  const k = G.camps.findIndex((c) => c.tier === 0 && !c.wild);
  clear(k);
  const c = G.camps[k];
  const home = cellIdx(c.x, c.z);
  terrData.fill(terrBit(HUMAN));
  terrData[home] = 0;
  const n = Z.n;
  dawn(every);
  expect([Z.n, c.left, c.tier, c.refilledAt]).toEqual([n, 0, 0, 0]);
});

test('turning off fog leaves no unseen camps', () => {
  newGame(1, 1, { ...DEFAULT_MAP, fog: 'off' });
  clear(K);
  dawn(every);
  expect(G.camps[K].left).toBe(0);
});

test.each(['ring_fortress', 'winter_gorge'])('%s fixed camps including bosses stay cleared', (id) => {
  const preset = MAP_PRESETS.find((p) => p.id === id);
  if (!preset) throw new Error(id);
  newGame(1, 1, preset.map);
  if (!G.founded) foundBaseAt(CAMP.x, CAMP.z, false);
  const fixed = G.scn.camp.filter((k) => k >= 0);
  expect(fixed.length).toBeGreaterThan(0);
  for (const k of fixed) clear(k);
  dawn(every);
  for (const k of fixed) expect(G.camps[k].left).toBe(0);
});
