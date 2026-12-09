// Friendly splash: building-fired stones hurt soldiers in the blast, never the hero; bolts and soldier shots don't.

import { expect, test } from 'vitest';
import { FRIENDLY } from './data/friendly-fire.ts';
import { SHOTS } from './data/shots.ts';
import { SOLDIER } from './data/units.ts';
import { ZTYPE } from './data/zombies.ts';
import { soldierArea } from './friendly-splash.ts';
import { fireProj, P, stepProjs } from './projectiles.ts';
import { freshGame, openGround } from './test-fixtures.ts';
import { uSpawn } from './units.ts';
import { zSpawn } from './zombies.ts';

const R = 4.5;

/** A game without soldiers and open ground around the flight path. */
function fresh(): void {
  freshGame(true);
  openGround(15, 0, 25);
}

const DMG = 45;

/** Fires a shot from (30, 0) at a zombie at (0, 0), lets it land, and returns where it did. */
function shoot(o: Parameters<typeof fireProj>[6], own = -1): [number, number] {
  const zi = zSpawn(ZTYPE.fat, 0, 0, false);
  fireProj(30, SHOTS.stoneY, 0, zi, DMG, 'siege', o, own);
  const at: [number, number] = [P.tx[0], P.tz[0]];
  for (let k = 0; k < 200 && P.n > 0; k++) stepProjs(0.05);
  return at;
}

test('a catapult stone hurts a soldier at the impact, not one beyond the radius, not the hero', () => {
  fresh();
  const zi = zSpawn(ZTYPE.fat, 0, 0, false);
  fireProj(30, SHOTS.stoneY, 0, zi, DMG, 'siege', { ...SHOTS.stone, splash: R });
  for (let k = 0; k < 60 && P.n > 0 && P.t[0] < 0.9; k++) stepProjs(0.05);
  const [tx, tz] = [P.tx[0], P.tz[0]];
  const near = uSpawn('ranger', tx, tz);
  const far = uSpawn('ranger', tx + R + 1, tz);
  const hero = uSpawn('hero', tx, tz);
  const [h0, f0, e0] = [near.hp, far.hp, hero.hp];
  for (let k = 0; k < 200 && P.n > 0; k++) stepProjs(0.05);
  expect(near.hp).toBeLessThan(h0);
  expect(far.hp).toBe(f0);
  expect(hero.hp).toBe(e0);
});

test('damage fades with distance by FRIENDLY.falloff', () => {
  fresh();
  const s = uSpawn('ranger', 0, 0);
  const t = uSpawn('ranger', R / 2, 0);
  const u = uSpawn('ranger', 0, 20);
  void u;
  soldierArea(0, 0, R, DMG, 'siege');
  const hit0 = s.def.hp - s.hp;
  const hitMid = t.def.hp - t.hp;
  expect(hit0).toBeGreaterThan(0);
  expect(hitMid / hit0).toBeCloseTo(1 - 0.5 * FRIENDLY.falloff, 5);
});

test('a garrisoned (off-map) soldier is untouched', () => {
  fresh();
  const s = uSpawn('ranger', 0, 0);
  s.alive = false;
  const hp = s.hp;
  soldierArea(0, 0, R, DMG, 'siege');
  expect(s.hp).toBe(hp);
});

test('a ballista bolt (no splash) hurts nobody', () => {
  fresh();
  const near = uSpawn('ranger', 0, 0);
  const hp = near.hp;
  shoot({ ...SHOTS.bolt, splash: 0 });
  expect(near.hp).toBe(hp);
});

test('a splash shot fired by a soldier does not hurt soldiers', () => {
  fresh();
  const shooter = uSpawn('ranger', 30, 0);
  const near = uSpawn('ranger', 0, 0);
  const hp = near.hp;
  shoot({ ...SOLDIER.arrow, splash: R }, shooter.slot);
  expect(near.hp).toBe(hp);
});
