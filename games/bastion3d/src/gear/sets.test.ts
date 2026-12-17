// Gear sets: set pieces drop only from their sources, count by distinct pieces, and each bonus does what
// data/sets.ts says (hunter crit and homing arrow, wall guard building damage and soldier armor).

import { rngStream } from '@wc3dev/core';
import { expect, test } from 'vitest';
import { bDamage, placeBuilding } from '../buildings/buildings.ts';
import { MELEE_WEAPON } from '../data/items.ts';
import { Q } from '../data/quality.ts';
import { SET_KEYS, SETS, type SetKey } from '../data/sets.ts';
import { ZTYPE } from '../data/zombies.ts';
import { freeNearFp, freshGame, runSim, withHero } from '../dev/test-fixtures.ts';
import { bladeCast, bladeStep, meleeHeroHit } from '../heroes/blade-skills.ts';
import { heroDef, heroRefresh } from '../heroes/hero.ts';
import { G } from '../sim/game-state.ts';
import { P, strike } from '../units/projectiles.ts';
import { SOL, uDamage, uSpawn } from '../units/units.ts';
import { Z, zIndex, zSpawn } from '../zombies/zombies.ts';
import { type Gear, gearName, rollSetPiece } from './gear.ts';
import { lootRoll } from './loot.ts';
import { setLive, setPieces } from './sets.ts';

const piece = (k: SetKey, p: number): Gear => ({
  base: SETS[k].pieces[p].base,
  q: Q.purple,
  lv: 5,
  aff: [],
  set: k,
  piece: p,
});
function carry(...items: Gear[]): void {
  items.forEach((g, s) => {
    G.hero.items[s] = g;
  });
  heroRefresh();
}

test('set pieces: purple, on their piece base and name; every piece of every set rolls', () => {
  const r = rngStream(3, 'test');
  const seen = new Set<string>();
  for (let n = 0; n < 200; n++) {
    const g = rollSetPiece(7, r);
    const k = g.set as SetKey;
    const p = SETS[k].pieces[g.piece ?? -1];
    seen.add(`${k}${g.piece}`);
    expect(g.q).toBe(Q.purple);
    expect(g.base).toBe(p.base);
    expect(gearName(g)).toBe(`${p.name}（7 级）`);
  }
  expect(seen.size).toBe(SET_KEYS.length * 3);
});

test('only chiefs and bosses drop set pieces', () => {
  freshGame();
  for (let n = 0; n < 200; n++) lootRoll('elite', 0, 0);
  expect(G.loot.drops.some((d) => d.gear.set)).toBe(false);
  for (let n = 0; n < 60; n++) lootRoll('chief', 0, 0);
  expect(G.loot.drops.some((d) => d.gear.set)).toBe(true);
});

test('pieces count once each; a fallen hero keeps only the stat bonus', () => {
  const { hero } = withHero();
  const base = heroDef().crit ?? 0;
  carry(piece('hunter', 0), piece('hunter', 0));
  expect(setPieces('hunter')).toBe(1);
  carry(piece('hunter', 0), piece('hunter', 2));
  expect(setPieces('hunter')).toBe(2);
  expect(hero.def.crit).toBeCloseTo(base + SETS.hunter.crit);
  expect(setLive('hunter')).toBe(2);
  hero.hp = 0;
  uDamage(hero, 1, 'chaos');
  runSim(0.1);
  expect(setLive('hunter')).toBe(0);
});

test('wall guard: two pieces cut building damage, three shield soldiers near the hero by a wall', () => {
  const { hero, shop } = withHero();
  const W = SETS.wall;
  const hp = shop.hp;
  carry(piece('wall', 0), piece('wall', 1));
  bDamage(shop, 100, 'chaos');
  expect(hp - shop.hp).toBeCloseTo(100 * W.bldTake);
  const u = uSpawn('ranger', hero.x + 1, hero.z);
  const hit = (): number => {
    const before = u.hp;
    uDamage(u, 50, 'chaos');
    const t = before - u.hp;
    u.hp = before;
    return t;
  };
  const plain = hit();
  carry(piece('wall', 0), piece('wall', 1), piece('wall', 2));
  runSim(0.1);
  expect(G.hero.guard).toBe(false); // no wall near
  placeBuilding('wall', ...freeNearFp('wall', hero.x + 3, hero.z + 3), true);
  runSim(0.1);
  expect(G.hero.guard).toBe(true);
  expect(hit()).toBeLessThan(plain);
});

test('hunter: three pieces send a homing arrow at another zombie on a hero crit', () => {
  const { hero } = withHero();
  for (const u of SOL) if (u !== hero) u.alive = false;
  carry(piece('hunter', 0), piece('hunter', 1), piece('hunter', 2));
  hero.def = { ...hero.def, crit: 1 };
  const a = zSpawn(ZTYPE.walker, hero.x + 6, hero.z, true);
  const b = zSpawn(ZTYPE.walker, hero.x + 6, hero.z + SETS.hunter.homingR - 2, true);
  for (const i of [a, b]) {
    Z.hp[i] = Z.mhp[i] = 1e6;
    Z.stun[i] = 1e3;
  }
  zIndex();
  expect(runSim(5, () => P.n > 0)).toBe(true);
  expect(P.n).toBe(2);
  expect(new Set([P.zi[0], P.zi[1]]).size).toBe(2);
  expect(P.dmg[1]).toBeCloseTo(P.dmg[0] * SETS.hunter.homing);
});

test('hunter: a melee critical hit also shoots the second target', () => {
  const { hero } = withHero('iron');
  for (const u of SOL) if (u !== hero) u.alive = false;
  carry({ ...piece('hunter', 0), base: MELEE_WEAPON.iron }, piece('hunter', 1), piece('hunter', 2));
  hero.def = { ...hero.def, crit: 1 };
  const a = zSpawn(ZTYPE.walker, hero.x + 1, hero.z, true);
  const b = zSpawn(ZTYPE.walker, hero.x + SETS.hunter.homingR, hero.z, true);
  Z.stun[a] = Z.stun[b] = 100;
  zIndex();
  expect(runSim(5, () => P.n > 0)).toBe(true);
  expect(P.n).toBe(1);
  expect(P.zi[0]).toBe(b);
});

test('wind: two pieces speed up attacks and the third adds one noncritical hit on another enemy', () => {
  const { hero: s } = withHero('blademaster');
  const rate = s.def.rate;
  carry(piece('wind', 0), piece('wind', 1));
  expect(s.def.rate).toBeCloseTo(rate / 1.1);
  carry(piece('wind', 0), piece('wind', 1), piece('wind', 2));
  const a = zSpawn(ZTYPE.walker, s.x + 2, s.z, true);
  const b = zSpawn(ZTYPE.walker, s.x + 5.35, s.z, true);
  const c = zSpawn(ZTYPE.walker, s.x + 5.75, s.z, true);
  Z.hp[a] = Z.hp[b] = Z.hp[c] = 5000;
  zIndex();
  meleeHeroHit(a, 0, true);
  expect(5000 - Z.hp[b]).toBeCloseTo(0.5 * s.def.dmg, 2);
  expect(Z.hp[c]).toBe(5000);
  const hp = Z.hp[b];
  G.hero.skills.bladestorm = 1;
  bladeCast('bladestorm', s, s.x, s.z, 1);
  bladeStep(0.05);
  expect(hp - Z.hp[b]).toBeCloseTo(0.5 * s.def.dmg, 2);
  bladeStep(0.4);
  expect(hp - Z.hp[b]).toBeCloseTo(0.5 * s.def.dmg, 2);
});
test('winter: reduced ghoul damage, refreshed two-second tag for the knight and no allied shot bonus', () => {
  const { hero: s } = withHero('lichking');
  const u = uSpawn('ghoul', s.x + 1, s.z);
  const loss = () => {
    const hp = u.hp;
    uDamage(u, 10, 'normal');
    return hp - u.hp;
  };
  const base = loss();
  carry(piece('winter', 0), piece('winter', 1));
  expect(loss()).toBeCloseTo(base * 0.85);
  carry(piece('winter', 0), piece('winter', 1), piece('winter', 2));
  const i = zSpawn(ZTYPE.walker, s.x + 1, s.z, true);
  Z.hp[i] = 5000;
  zIndex();
  function hit(source: typeof s) {
    const hp = Z.hp[i];
    strike(i, 10, 'normal', false, source);
    return hp - Z.hp[i];
  }
  const n = hit(u);
  G.time += 1;
  expect(hit(u)).toBeCloseTo(n * 1.1);
  G.time += 1.1;
  expect(hit(s)).toBeCloseTo(n * 1.1);
  expect(hit(uSpawn('ranger', s.x, s.z))).toBeCloseTo(n);
  G.time += 1;
  expect(hit(s)).toBeCloseTo(n);
});
