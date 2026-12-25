// Kill income and mutation effects on the actual damage, death and nest spawn paths.

import { beforeEach, expect, test } from 'vitest';
import { bossStep } from '../boss/boss.ts';
import { BOSS, bossPlay } from '../boss/boss-state.ts';
import { crushStep, trampleTrees } from '../boss/tree-crush.ts';
import { BLD, bDamage, bDestroy, placeBuilding } from '../buildings/buildings.ts';
import { FACTION } from '../data/factions.ts';
import { FIRE_POT } from '../data/firebearer.ts';
import { SPECIAL_STATS } from '../data/foe-stats.ts';
import { TROOPS } from '../data/horde-buildings.ts';
import { DEFAULT_MAP } from '../data/map.ts';
import { MUTATIONS as D, FEED, type MutationKey } from '../data/mutations.ts';
import { OIL } from '../data/oil.ts';
import { RAM } from '../data/ram.ts';
import { DEFAULT_RULES } from '../data/rules.ts';
import { BURN } from '../data/status.ts';
import { BOSS_DEF, FELL, ZRANK, ZTYPE } from '../data/zombies.ts';
import { openGround, runSim } from '../dev/test-fixtures.ts';
import { igniteBuilding } from '../fire/building-fire.ts';
import { oilStep } from '../fire/oil.ts';
import { heroArea } from '../heroes/hero-area.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { CMD } from '../sim/commands.ts';
import { E, EV } from '../sim/events.ts';
import { newGame } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { SR } from '../sim/sim-rng.ts';
import { fireProj, stepProjs } from '../units/projectiles.ts';
import { uClear, uDamage, uSpawn } from '../units/units.ts';
import { cellX, cellZ, trees } from '../world/grid.ts';
import { bloatStep } from '../zombies/bloat.ts';
import { zStatusAdd } from '../zombies/status.ts';
import { spawnFromQueue } from '../zombies/waves.ts';
import { zStatusRun } from '../zombies/zombie-burn.ts';
import { zDamage, zKill } from '../zombies/zombie-damage.ts';
import { zBldPow, zPow } from '../zombies/zombie-power.ts';
import { Z, zClear, zIndex, zSpawn } from '../zombies/zombies.ts';
import { mutationStep } from './horde-research.ts';
import { nestTroops } from './horde-troops.ts';

const H = FACTION.horde;
const N = FACTION.neutral;
const income = () => wallet(H).essence;
const dt = 1 / SIM_HZ;

beforeEach(() => {
  newGame(2.2, 3);
  wallet(H).essence = 0;
  uClear();
  zClear();
  openGround(10, 10, 6);
  G.nextWave = 1e9;
  G.ecoT = 1e9;
});

function finish(key: MutationKey): void {
  const pool = placeBuilding('pool', 25, 25, true);
  wallet(H).essence += D[key].essence;
  expect(CMD.exec(G, { t: 'horde', op: 'mutate', f: H, pool: pool.id, key }) ?? '').toBe('');
  G.time += D[key].time;
  mutationStep(dt);
  bDestroy(pool, true);
}

test.each([H, N])('a melee kill by faction %i pays by population only for horde zombies', (f) => {
  const s = uSpawn('sniper', 10, 10);
  s.hp = 1;
  const i = zSpawn(ZTYPE.fat, 10.5, 10);
  Z.f[i] = f;
  // Give the attacker a swing before the wounded unit retreats, independent of the map spawn RNG.
  Z.think[i] = 0;
  Z.vr[i] = 0.54;
  runSim(4, () => !s.alive);
  expect(s.alive).toBe(false);
  expect(income()).toBe(f === H ? FEED.perPop * s.def.pop : 0);
});

test('a zombie breaking a house gets the flat award only once', () => {
  const b = placeBuilding('house', 10, 10, true);
  b.hp = 1;
  zSpawn(ZTYPE.fat, b.x + b.def.w / 2 + 0.2, b.z);
  runSim(4, () => !b.alive);
  expect(b.alive).toBe(false);
  bDamage(b, b.mhp, 'chaos', H);
  expect(income()).toBe(FEED.house);
});

test.each(['soldier', 'house'])('spike projectiles credit the horde for a %s', (target) => {
  placeBuilding('spike', 10, 10, true);
  const s = target === 'house' ? placeBuilding('house', 14, 10, true) : uSpawn('ranger', 14, 10);
  s.hp = 1;
  runSim(2, () => !s.alive);
  expect(s.alive).toBe(false);
  expect(income()).toBe(target === 'house' ? FEED.house : FEED.perPop * (s.def.pop ?? 0));
});

test.each(['slam', 'nova'])('the King earns both awards with a %s', (attack) => {
  const i = zSpawn(ZTYPE.boss, 10, 10);
  const b = placeBuilding('house', 10, 10, true);
  const s = uSpawn('ranger', 10, 10);
  s.hp = b.hp = 1;
  if (attack === 'nova') {
    BOSS.phase = 3;
    BOSS.novaCd = 0;
  } else {
    Z.yaw[i] = 0;
    Z.z[i] -= BOSS_DEF.reach;
    bossPlay('attack');
    BOSS.t = BOSS_DEF.impactAt;
  }
  bossStep(i, dt);
  expect(income()).toBe(FEED.house + FEED.perPop * s.def.pop);
});

test.each([H, N])('a tree felled by faction %i retains its source across a save', (source) => {
  const c = trees[trees.length >> 1].c;
  const x = cellX(c);
  const z = cellZ(c);
  const s = uSpawn('sniper', x, z);
  s.hp = 1;
  trampleTrees(x - 1, z, source);
  const saved = saveGame();
  newGame(1);
  loadGame(saved);
  crushStep(FELL.dur);
  expect(G.deaths).toBe(1);
  expect(income()).toBe(source === H ? FEED.perPop * s.def.pop : 0);
});

test.each([H, N])('a delayed bloater burst retains faction %i', (f) => {
  const s = uSpawn('ranger', 10, 10);
  s.hp = 1;
  const i = zSpawn(ZTYPE.walker, 10, 10);
  Z.rank[i] = ZRANK.bloat;
  Z.f[i] = f;
  zKill(i);
  bloatStep();
  expect(s.alive).toBe(false);
  expect(income()).toBe(f === H ? FEED.perPop * s.def.pop : 0);
});

test('hero, other faction, other buildings and unattributed deaths give nothing', () => {
  uDamage(uSpawn('hero', 10, 10), 1e6, 'chaos', H);
  uDamage(uSpawn('ranger', 10, 10, N), 1e6, 'chaos', H);
  uDamage(uSpawn('ranger', 10, 10), 1e6, 'chaos');
  bDamage(placeBuilding('house', 10, 10, true, N), 1e6, 'chaos', H);
  bDamage(placeBuilding('house', 14, 10, true), 1e6, 'chaos', N);
  bDamage(placeBuilding('tower', 10, 14, true), 1e6, 'chaos', H);
  expect(income()).toBe(0);
});

test('fire and player demolition after a horde hit award nothing', () => {
  const b = placeBuilding('house', 10, 10, true);
  bDamage(b, 1, 'normal', H);
  b.hp = 1;
  igniteBuilding(b);
  expect(b.alive).toBe(false);
  const a = placeBuilding('house', 14, 10, true);
  bDamage(a, 1, 'normal', H);
  expect(CMD.exec(G, { t: 'demolish', id: a.id }) ?? '').toBe('');
  expect(a.alive).toBe(false);
  expect(income()).toBe(0);
});

test.each([1, 1.5])('fixed waves at difficulty %f have no income, troops or research', (diff) => {
  newGame(diff, 7, DEFAULT_MAP, { ...DEFAULT_RULES, horde: 'off' });
  uDamage(uSpawn('sniper', 10, 10), 1e6, 'chaos', H);
  bDamage(placeBuilding('house', 10, 10, true), 1e6, 'chaos', H);
  expect(income()).toBe(0);
  const b = placeBuilding('pool', 20, 20, true);
  wallet(H).essence = 1000;
  expect(CMD.exec(G, { t: 'horde', op: 'mutate', f: H, pool: b.id, key: 'infection' })).toBeTruthy();
  nestTroops(1);
  expect(G.spawnQ).toHaveLength(0);
});

test('infection multiplies both awards, not guard kills, and emits only the two earned amounts', () => {
  finish('infection');
  EV.clear();
  const s = uSpawn('sniper', 10, 10);
  uDamage(s, 1e6, 'chaos', H);
  uDamage(s, 1e6, 'chaos', H);
  uDamage(uSpawn('ranger', 10, 10), 1e6, 'chaos', N);
  bDamage(placeBuilding('house', 10, 10, true), 1e6, 'chaos', H);
  const amounts: number[] = [];
  for (let i = 0; i < EV.n; i++) if (EV.kind[i] === E.hordeFed) amounts.push(EV.v[i]);
  expect(amounts).toEqual([s.def.pop * FEED.perPop * D.infection.factor, FEED.house * D.infection.factor]);
  expect(income()).toBe(amounts[0] + amounts[1]);
});

function pair(): [number, number] {
  const i = zSpawn(ZTYPE.fat, 10, 10);
  const j = zSpawn(ZTYPE.fat, 10, 10);
  Z.f[j] = N;
  zIndex();
  return [i, j];
}

test('hide and siege affect existing horde zombies only, including after load and restart', () => {
  const [i, j] = pair();
  finish('hide');
  finish('siege');
  const save = saveGame();
  newGame(1, 7);
  expect(zBldPow(zSpawn(ZTYPE.fat, 10, 10), 'wall')).toBe(1);
  loadGame(save);
  for (const k of [i, j]) {
    expect(zBldPow(k, 'wall')).toBe(k === i ? D.siege.factor : 1);
    expect(zPow(k)).toBe(1);
    zDamage(k, 10, 'pierce');
  }
  expect(Z.mhp[i] - Z.hp[i]).toBeCloseTo((Z.mhp[j] - Z.hp[j]) * D.hide.factor);
});

test.each(['burn', 'oil', 'pot', 'flare', 'magic'])('fireproof distinguishes %s and spares guards', (hit) => {
  const [i, j] = pair();
  finish('fireproof');
  if (hit === 'burn') {
    for (const k of [i, j]) {
      zStatusAdd(k, 'burn', BURN.dur);
      zStatusRun(k, dt);
    }
  } else if (hit === 'oil') {
    const oil = placeBuilding('oil', 10 + OIL.r, 10, true);
    igniteBuilding(oil);
    oilStep(dt);
    oilStep(OIL.fuse);
  } else if (hit === 'pot') {
    const s = uSpawn('firebearer', 10, 9);
    fireProj(s.x, 1, s.z, i, s.def.dmg, s.def.atkType, FIRE_POT.shot, s.slot);
    stepProjs(1);
  } else heroArea(10, 10, 3, 10, 0, 0, 'magic', hit === 'flare' ? BURN.dur : 0);
  expect(Z.hp[j]).toBeLessThan(Z.mhp[j]);
  expect(Z.mhp[i] - Z.hp[i]).toBeCloseTo((Z.mhp[j] - Z.hp[j]) * (hit === 'magic' ? 1 : D.fireproof.factor));
});

test('a grown pool still multiplies the fat share after siege, leaving the ram share intact', () => {
  finish('siege');
  const nests = BLD.filter((b) => b.f === H && b.def.terr > 0);
  for (const nest of nests) placeBuilding('pool', nest.x + 7, nest.z, true);
  wallet(H).essence = 10000;
  const seed = SR.ai.state;
  nestTroops(1);
  SR.ai.state = seed;
  const fat = TROOPS.fat * TROOPS.poolMul;
  const start = fat + TROOPS.runner;
  expect(G.spawnQ).toHaveLength(nests.length * TROOPS.max);
  for (const q of G.spawnQ) {
    const roll = SR.ai();
    expect(q.type === ZTYPE.fat).toBe(roll < fat);
    expect(q.elite === ZRANK.ram).toBe(roll >= start && roll < start + D.siege.ramShare);
  }
});

test('siege buys real rams at the data price, even after the pool falls and before natural wave rams', () => {
  wallet(H).essence = 10000;
  nestTroops(RAM.from);
  expect(G.spawnQ.every((q) => !q.elite)).toBe(true);
  G.time += TROOPS.spread;
  spawnFromQueue();
  expect(Z.rank.subarray(0, Z.n)).not.toContain(ZRANK.ram);
  zClear();
  finish('siege');
  const before = income();
  nestTroops(1);
  const rams = G.spawnQ.filter((q) => q.elite === ZRANK.ram);
  expect(rams.length).toBeGreaterThan(0);
  const cost = G.spawnQ.reduce((sum, q) => sum + (q.elite ? D.siege.ramCost : TROOPS.cost[q.type as 0 | 1 | 2]), 0);
  expect(income()).toBe(before - cost);
  G.time += TROOPS.spread;
  spawnFromQueue();
  const spawned = Array.from({ length: Z.n }, (_, i) => i).filter((i) => Z.rank[i] === ZRANK.ram);
  expect(spawned).toHaveLength(rams.length);
  for (const i of spawned) expect(Z.mhp[i]).toBeCloseTo(SPECIAL_STATS.ram.hp);
  expect(BLD.some((b) => b.alive && b.def.key === 'pool')).toBe(false);
});
