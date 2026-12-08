// Morale: a soldier outnumbered by awake zombies is shaken (shots cut by MORALE.dmg); heroes never; no RNG drawn.
import { beforeEach, expect, test } from 'vitest';
import { rollShot } from './combat-stats.ts';
import { MORALE } from './data/morale.ts';
import { ZTYPE } from './data/zombies.ts';
import { shaken } from './morale.ts';
import { SR } from './sim-rng.ts';
import { freshGame, withHero } from './test-fixtures.ts';
import { SOL, type Soldier, uSpawn } from './units.ts';
import { zIndex, zSpawn } from './zombies.ts';

const swarm = (x: number, z: number, n: number, active = true): void => {
  for (let k = 0; k < n; k++) zSpawn(ZTYPE.fat, x + (k % 4) * 0.5, z + 1 + Math.floor(k / 4) * 0.5, active);
  zIndex();
};

beforeEach(() => freshGame(true));

/** The hero alone (parked far away); the starting rangers are gone. */
const alone = (): Soldier => {
  const { hero } = withHero();
  for (const s of SOL) if (s !== hero) s.alive = false;
  hero.x = hero.z = -40;
  return hero;
};

test('an outnumbered ranger is shaken; allies, few zombies, dormant zombies or distance spare it', () => {
  alone();
  const r = uSpawn('ranger', 0, 0);
  swarm(0, 0, MORALE.minZombies - 1);
  expect(shaken(r)).toBe(false);
  swarm(0, 0, 1);
  expect(shaken(r)).toBe(true);

  const far = uSpawn('ranger', MORALE.r + 5, 0);
  expect(shaken(far)).toBe(false);

  const a = Math.floor((MORALE.minZombies + 1) / MORALE.ratio);
  for (let k = 0; k < a; k++) uSpawn('ranger', -2 - k * 0.2, -2);
  expect(shaken(r)).toBe(false);
});

test('dormant zombies do not count', () => {
  alone();
  const r = uSpawn('ranger', 0, 0);
  swarm(0, 0, MORALE.minZombies * 2, false);
  expect(shaken(r)).toBe(false);
});

test('heroes never waver; a shaken ranger rolls cut damage without drawing from the RNG', () => {
  const hero = alone();
  hero.x = hero.z = 0;
  const r = uSpawn('ranger', 0.5, 0);
  swarm(0, 0, MORALE.minZombies * 10);
  expect(shaken(hero)).toBe(false);
  expect(rollShot(hero).dmg).toBeGreaterThanOrEqual(hero.def.dmg);
  hero.x = hero.z = -40;
  expect(shaken(r)).toBe(true);
  const before = JSON.stringify(SR);
  expect(rollShot(r).dmg).toBeCloseTo(r.def.dmg * MORALE.dmg);
  expect(JSON.stringify(SR)).toBe(before);
});
