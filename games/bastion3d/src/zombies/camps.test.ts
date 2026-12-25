// Neutral camp rules: placement and tiers, tougher sleeping guards, the leash home, clearing rewards and item pickup.

import { hypot } from '@wc3dev/core';
import { expect, test } from 'vitest';
import { BLD, placeBuilding } from '../buildings/buildings.ts';
import { CAMPS } from '../data/camps.ts';
import { BROOD_STATS } from '../data/foe-stats.ts';
import { wildKind } from '../data/frontier.ts';
import { WAVES } from '../data/game.ts';
import { HERO } from '../data/hero.ts';
import { LOOT_SRC } from '../data/loot.ts';
import { NIGHT } from '../data/night.ts';
import { RUNE_RULE } from '../data/runes.ts';
import { UDEF } from '../data/units.ts';
import { ZRANK, ZT } from '../data/zombies.ts';
import { findSpot, runSim } from '../dev/test-fixtures.ts';
import { heroUnit } from '../heroes/hero.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { type Soldier, uDamage } from '../units/units.ts';
import { fDist } from '../world/flow.ts';
import { cellIdx, HALF } from '../world/grid.ts';
import { campCount, campFar, campTier } from './camps.ts';
import { freeCellsInRing } from './waves.ts';
import { zKill } from './zombie-damage.ts';
import { zPow } from './zombie-power.ts';
import { Z, ZSTATE, zRemove, zRowOf, zWake } from './zombies.ts';

/** Rows of camp k's guards (living). */
/** The first drawn camp: the packs of the map's neutral domain stand before it. */
const K = 5;
const guards = (k: number): number[] =>
  [...Array(Z.n).keys()].filter((i) => Z.camp[i] === k + 1 && Z.state[i] !== ZSTATE.dying);

/** A new game with only the camp guards left, no waves, and the hero summoned at the base. */
function campGame(): Soldier {
  newGame(1);
  G.nextWave = 1e9;
  wallet(HUMAN).gold = 5000;
  wallet(HUMAN).wood = 5000;
  for (let i = Z.n - 1; i >= 0; i--) if (!Z.camp[i]) zRemove(i);
  const altar = placeBuilding('altar', ...findSpot('altar'), true);
  command({ t: 'train', id: altar.id, unit: 'hero' });
  runSim(UDEF.hero.bt + 0.5);
  const s = heroUnit();
  if (!s) throw new Error('no hero');
  return s;
}

/** Puts soldier s at (x, z), standing. */
function put(s: Soldier, x: number, z: number): void {
  s.x = x;
  s.z = z;
  s.path = null;
  command({ t: 'halt', ids: [s.id], kind: 'hold' });
}

test('a new map has its camps: tier by distance, sleeping guards that are tougher, no sleeping group close by', () => {
  newGame(1);
  expect(G.camps.length).toBe(campCount(HALF) + LAYER.camps.length);
  expect(G.camps.length).toBeGreaterThan(2);
  // a medium map with the base in the middle still has every tier (the band is split by share, not by metres)
  expect(new Set(G.camps.map((c) => c.tier)).size).toBe(CAMPS.tiers.length);
  const far = campFar(freeCellsInRing(CAMPS.near, HALF - CAMPS.edge));
  G.camps.forEach((c, k) => {
    if (c.wild) return;
    const T = CAMPS.tiers[c.tier];
    expect(c.tier).toBe(campTier(hypot(c.x, c.z), far));
    const rows = guards(k);
    expect(rows.length).toBe(c.left);
    expect(rows.every((i) => Z.state[i] === ZSTATE.dormant)).toBe(true);
    const lead = rows.find((i) => Z.rank[i] === ZRANK.leader) ?? -1;
    expect([Z.x[lead], Z.z[lead]]).toEqual([c.x, c.z]);
    expect(Z.mhp[lead]).toBe(BROOD_STATS[c.tier].hp);
    for (const i of rows) if (i !== lead) expect(Z.mhp[i]).toBe(ZT[Z.type[i]].hp * T.hpMul);
    for (const o of G.camps) if (o !== c) expect(hypot(o.x - c.x, o.z - c.z)).toBeGreaterThanOrEqual(CAMPS.spacing);
  });
  for (let i = 0; i < Z.n; i++) {
    if (Z.camp[i]) continue;
    const near = Math.min(...G.camps.map((c) => hypot(Z.x[i] - c.x, Z.z[i] - c.z)));
    expect(near).toBeGreaterThan(CAMPS.clear - 4);
  }
});

test('guards hit harder by tier, more at night', () => {
  newGame(1);
  const [i] = guards(K);
  const pow = CAMPS.tiers[G.camps[K].tier][Z.rank[i] === ZRANK.leader ? 'leaderPow' : 'pow'];
  expect(zPow(i)).toBe(pow);
  G.night = true;
  expect(zPow(i)).toBeCloseTo(pow * NIGHT.dmg);
});

test('guards chase a soldier within the leash, then walk home and fall asleep at full health', () => {
  const hero = campGame();
  const c = G.camps[K];
  put(hero, c.x + CAMPS.leash - 3, c.z);
  runSim(0.2);
  const rows = guards(K);
  for (const i of rows) zWake(i);
  runSim(1.5);
  expect(rows.some((i) => Z.tgt[i] === hero.slot)).toBe(true);
  Z.hp[rows[0]] = 1;
  put(hero, c.x + CAMPS.leash + 30, c.z);
  expect(runSim(30, () => rows.every((i) => Z.state[i] === ZSTATE.dormant))).toBe(true);
  // asleep, the crowd may still shove a guard a little past the home radius
  for (const i of rows) expect(hypot(Z.x[i] - c.x, Z.z[i] - c.z)).toBeLessThan(CAMPS.home + 1);
  expect(Z.hp[rows[0]]).toBe(Z.mhp[rows[0]]);
});

test('guards hit from beyond the leash chase farther and stay awake: no reset to full health while shot', () => {
  const hero = campGame();
  const c = G.camps[K];
  put(hero, c.x + CAMPS.alert.r + 30, c.z);
  runSim(0.2);
  const rows = guards(K);
  for (const i of rows) zWake(i);
  Z.hp[rows[0]] = 1;
  const shot = (): void => {
    for (const i of rows) Z.hitT[i] = G.time;
  };
  shot();
  runSim(3, undefined, shot); // shot at from out of reach: they gather at home awake, still hurt
  expect(rows.some((i) => Z.state[i] === ZSTATE.dormant)).toBe(false);
  expect(Z.hp[rows[0]]).toBe(1);
  put(hero, c.x + CAMPS.leash + 6, c.z); // past the leash, inside the alert range
  runSim(1.5, undefined, shot);
  expect(rows.some((i) => Z.tgt[i] === hero.slot)).toBe(true);
  put(hero, c.x + CAMPS.alert.r + 30, c.z);
  expect(runSim(CAMPS.alert.t + 30, () => rows.every((i) => Z.state[i] === ZSTATE.dormant))).toBe(true);
  expect(Z.hp[rows[0]]).toBe(Z.mhp[rows[0]]);
});

test('clearing a camp pays gold and hero xp; the leader drops gear', () => {
  campGame();
  const c = G.camps[K];
  const T = CAMPS.tiers[c.tier];
  wallet(HUMAN).gold = 0;
  const gold = wallet(HUMAN).gold;
  const xp = G.hero.xp;
  for (const i of guards(K)) zKill(i);
  expect([c.left, wallet(HUMAN).gold - gold, G.hero.xp - xp]).toEqual([
    0,
    T.gold,
    Math.min(T.xp, HERO.xpTo.at(-1) ?? 0),
  ]);
  G.runes = Array.from({ length: RUNE_RULE.max }, (_, k) => ({ id: 900 + k, kind: 'gold' as const, x: 0, z: 0 }));
  G.rules = { ...G.rules, heroXpMul: 2 };
  const xp2 = G.hero.xp;
  for (const i of guards(K + 1)) zKill(i);
  expect(G.hero.xp - xp2).toBe(CAMPS.tiers[G.camps[K + 1].tier].xp * 2);
  // a full map of runes still gets the camp's reward: the oldest rune makes way
  expect(G.runes.length).toBe(RUNE_RULE.max);
  expect(G.runes.map((r) => r.id)).not.toContain(900);
  expect(G.runes.at(-1)).toMatchObject({ x: G.camps[K + 1].x, z: G.camps[K + 1].z });
  expect(G.loot.drops.length).toBeGreaterThanOrEqual(LOOT_SRC.chief.n);
});

test('a camp cleared while the hero is down or not yet summoned banks its xp; the levels come when it stands', () => {
  const hero = campGame();
  uDamage(hero, 1e6, 'chaos');
  runSim(0.1);
  expect(G.hero.slot).toBe(-1);
  const lv = G.hero.level;
  const xp = G.hero.xp;
  G.hero.xp = HERO.xpTo[lv - 1] - 1;
  for (const i of guards(K)) zKill(i);
  expect(G.hero.xp - (HERO.xpTo[lv - 1] - 1)).toBe(CAMPS.tiers[G.camps[K].tier].xp);
  expect(G.hero.level).toBe(lv);
  expect(xp).toBeLessThan(G.hero.xp);
  const altar = [...BLD].find((b) => b.alive && b.def.key === 'altar');
  if (!altar) throw new Error('no altar');
  command({ t: 'train', id: altar.id, unit: 'hero' });
  expect(runSim(UDEF.hero.bt * 2, () => G.hero.level > lv)).toBe(true);
  newGame(1);
  for (const i of guards(K)) zKill(i);
  expect([G.hero.summoned, G.hero.xp]).toEqual([false, CAMPS.tiers[G.camps[K].tier].xp]);
});

test('the final wave wakes every sleeping zombie on the map; camp guards leave their camps for the base', () => {
  newGame(1);
  G.wave = WAVES - 1;
  G.nextWave = G.time;
  const [g] = guards(K);
  const id = Z.id[g];
  // flow distance, not straight-line: the way to the base may first wind around a wood
  const left = (i: number): number => fDist[cellIdx(Z.x[i], Z.z[i])];
  const d0 = left(g);
  runSim(0.1);
  expect(G.finalSpawned).toBe(true);
  // the beasts of a domain sleep on
  for (let i = 0; i < Z.n; i++) if (!wildKind(Z.rank[i])) expect(Z.state[i]).not.toBe(ZSTATE.dormant);
  expect(Z.wave[g]).toBeGreaterThan(0); // the woken count toward the win (winCheck)
  runSim(20);
  const i = zRowOf(id, g);
  expect(left(i)).toBeLessThan(d0 - 10);
});
