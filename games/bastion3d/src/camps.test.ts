// Neutral camp rules: placement and tiers, tougher sleeping guards, the leash home, clearing rewards and item pickup.
import { hypot } from '@wc3dev/core';
import { expect, test } from 'vitest';
import { placeBuilding } from './buildings.ts';
import { campCount, campTier } from './camps.ts';
import { command } from './commands.ts';
import { CAMPS } from './data/camps.ts';
import { WAVES } from './data/game.ts';
import { HERO } from './data/hero.ts';
import { NIGHT } from './data/night.ts';
import { UDEF } from './data/units.ts';
import { ZRANK, ZT } from './data/zombies.ts';
import { fDist } from './flow.ts';
import { newGame } from './game.ts';
import { G } from './game-state.ts';
import { cellIdx, HALF } from './grid.ts';
import { heroUnit } from './hero.ts';
import { findSpot, runSim } from './test-fixtures.ts';
import type { Soldier } from './units.ts';
import { Z, ZSTATE, zKill, zPow, zRemove, zRowOf, zWake } from './zombies.ts';

/** Rows of camp k's guards (living). */
const guards = (k: number): number[] =>
  [...Array(Z.n).keys()].filter((i) => Z.camp[i] === k + 1 && Z.state[i] !== ZSTATE.dying);

/** A new game with only the camp guards left, no waves, and the hero summoned at the base. */
function campGame(): Soldier {
  newGame(1);
  G.nextWave = 1e9;
  G.gold = 5000;
  G.wood = 5000;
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
  expect(G.camps.length).toBe(campCount(HALF));
  expect(G.camps.length).toBeGreaterThan(2);
  G.camps.forEach((c, k) => {
    const T = CAMPS.tiers[c.tier];
    expect(c.tier).toBe(campTier(hypot(c.x, c.z)));
    const rows = guards(k);
    expect(rows.length).toBe(c.left);
    expect(rows.every((i) => Z.state[i] === ZSTATE.dormant)).toBe(true);
    const lead = rows.find((i) => Z.rank[i] === ZRANK.leader) ?? -1;
    expect([Z.x[lead], Z.z[lead]]).toEqual([c.x, c.z]);
    expect(Z.mhp[lead]).toBe(ZT[T.leader].hp * T.hpMul * T.leaderHp);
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
  const [i] = guards(0);
  const pow = CAMPS.tiers[G.camps[0].tier].pow;
  expect(zPow(i)).toBe(pow);
  G.night = true;
  expect(zPow(i)).toBeCloseTo(pow * NIGHT.dmg);
});

test('guards chase a soldier within the leash, then walk home and fall asleep at full health', () => {
  const hero = campGame();
  const c = G.camps[0];
  put(hero, c.x + CAMPS.leash - 3, c.z);
  runSim(0.2);
  const rows = guards(0);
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

test('clearing a camp pays gold and hero xp and drops an item; the hero picks it up with a free slot', () => {
  const hero = campGame();
  const c = G.camps[0];
  const T = CAMPS.tiers[c.tier];
  const gold = G.gold;
  const xp = G.hero.xp;
  for (const i of guards(0)) zKill(i);
  expect([c.left, G.gold - gold, G.hero.xp - xp]).toEqual([0, T.gold, Math.min(T.xp, HERO.xpTo.at(-1) ?? 0)]);
  expect(G.loot.length).toBe(1);
  const [l] = G.loot;
  expect([l.x, l.z, T.loot.includes(l.item as never)]).toEqual([c.x, c.z, true]);
  G.hero.items.fill('potion');
  put(hero, c.x, c.z + 1);
  runSim(0.5);
  expect(G.loot.length).toBe(1);
  G.hero.items[2] = null;
  runSim(0.2);
  expect([G.loot.length, G.hero.items[2]]).toEqual([0, l.item]);
});

test('the final wave wakes every sleeping zombie on the map; camp guards leave their camps for the base', () => {
  newGame(1);
  G.wave = WAVES - 1;
  G.nextWave = G.time;
  const [g] = guards(0);
  const id = Z.id[g];
  // flow distance, not straight-line: the way to the base may first wind around a wood
  const left = (i: number): number => fDist[cellIdx(Z.x[i], Z.z[i])];
  const d0 = left(g);
  runSim(0.1);
  expect(G.finalSpawned).toBe(true);
  for (let i = 0; i < Z.n; i++) expect(Z.state[i]).not.toBe(ZSTATE.dormant);
  runSim(20);
  const i = zRowOf(id, g);
  expect(left(i)).toBeLessThan(d0 - 10);
});
