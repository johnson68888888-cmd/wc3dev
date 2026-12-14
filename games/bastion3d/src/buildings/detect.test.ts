// Lit buildings (bLit) and zombie targetability (targetable): braziers and burning finished buildings count as lit;
// every living zombie is directly targetable without stealth detection.
import { expect, test } from 'vitest';
import { BLD_RULES } from '../data/building-rules.ts';
import { ZTYPE } from '../data/zombies.ts';
import { freeNearFp, freshGame } from '../dev/test-fixtures.ts';
import { Z, ZSTATE, zSpawn } from '../zombies/zombies.ts';
import { placeBuilding } from './buildings.ts';
import { bLit, targetable } from './detect.ts';

test('finished braziers and burning buildings count as lit; unfinished or intact non-lit buildings do not', () => {
  freshGame(true);
  const [tx, tz] = freeNearFp('tower', 45, 0);
  const site = placeBuilding('tower', tx, tz);
  expect(bLit(site)).toBe(false);
  site.done = true;
  expect(bLit(site)).toBe(true);

  const [bx, bz] = freeNearFp('brazier', 45, 6);
  const brazier = placeBuilding('brazier', bx, bz, true);
  expect(bLit(brazier)).toBe(true);

  const [hx, hz] = freeNearFp('house', 45, -6);
  const house = placeBuilding('house', hx, hz, true);
  expect(bLit(house)).toBe(false);
  house.hp = house.mhp * BLD_RULES.ignite * 0.5;
  expect(bLit(house)).toBe(true);
});

test('every living zombie is targetable and dying ones are not', () => {
  freshGame(true);
  const i = zSpawn(ZTYPE.walker, 40, 0, false);
  expect(targetable(i)).toBe(true);
  Z.state[i] = ZSTATE.dying;
  expect(targetable(i)).toBe(false);
});
