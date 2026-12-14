// Collapse rule: a destroyed building crushes zombies and soldiers beside it; quiet demolish, walls and the cc do not.
import { expect, test } from 'vitest';
import { COLLAPSE } from '../data/collapse.ts';
import { ZTYPE } from '../data/zombies.ts';
import { findSpot, freshGame, wallRing } from '../dev/test-fixtures.ts';
import { type SOL, uSpawn } from '../units/units.ts';
import { HALF } from '../world/grid.ts';
import { Z, zIndex, zSpawn } from '../zombies/zombies.ts';
import { type Building, bDestroy, placeBuilding } from './buildings.ts';
import { collapseDamage, collapseRadius } from './collapse.ts';

/** A finished house with a tough zombie and a ranger beside it and the same two far away. */
function scene(): { b: Building; near: number; far: number; sNear: (typeof SOL)[number]; sFar: (typeof SOL)[number] } {
  freshGame(true);
  const b = placeBuilding('house', ...findSpot('house'), true);
  const r = collapseRadius(b);
  const tough = (x: number, z: number): number => {
    const i = zSpawn(ZTYPE.fat, x, z, true);
    Z.hp[i] = Z.mhp[i] = 1e6;
    return i;
  };
  const near = tough(b.x + r - 0.5, b.z);
  const far = tough(b.x + r + 6, b.z);
  zIndex();
  const sNear = uSpawn('ranger', b.x, b.z + r - 0.5);
  const sFar = uSpawn('ranger', b.x, b.z - r - 6);
  return { b, near, far, sNear, sFar };
}

function zombieHurt(i: number): number {
  return Z.mhp[i] - Z.hp[i];
}

test('a destroyed house crushes the zombie beside it, sparing far zombies and friendly soldiers', () => {
  const { b, near, far, sNear, sFar } = scene();
  const dmg = collapseDamage(b);
  const hp = sNear.hp;
  bDestroy(b);
  expect(dmg).toBeGreaterThanOrEqual(COLLAPSE.min);
  expect(zombieHurt(near)).toBeGreaterThan(0);
  expect(zombieHurt(far)).toBe(0);
  expect(sNear.hp).toBe(hp);
  expect(sFar.hp).toBe(sFar.def.hp);
});

test('quiet demolish does not crush', () => {
  const { b, near, sNear } = scene();
  const hp = sNear.hp;
  bDestroy(b, true);
  expect([zombieHurt(near), sNear.hp]).toEqual([0, hp]);
});

test('a wall falling does not crush', () => {
  freshGame(true);
  const [w] = wallRing('wall', HALF - 3, HALF - 3, HALF + 3, HALF + 3);
  const i = zSpawn(ZTYPE.fat, w.x + 0.5, w.z, true);
  Z.hp[i] = Z.mhp[i] = 1e6;
  zIndex();
  expect(collapseDamage(w)).toBe(0);
  bDestroy(w);
  expect(zombieHurt(i)).toBe(0);
});

test('crush damage scales with max hp within [min, max]', () => {
  freshGame(true);
  const b = placeBuilding('house', ...findSpot('house'), true);
  expect(collapseDamage(b)).toBe(Math.max(COLLAPSE.min, Math.min(COLLAPSE.max, b.mhp * COLLAPSE.dmgPerHp)));
});
