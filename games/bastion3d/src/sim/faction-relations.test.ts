// Relations steer the fight (design/horde-buildings.md 2.4): nobody targets or splashes an ally, and the horde's flow
// field leads only to buildings of factions it is at war with.
import { beforeEach, expect, test } from 'vitest';
import { placeBuilding } from '../buildings/buildings.ts';
import { FACTION } from '../data/factions.ts';
import { ZTYPE } from '../data/zombies.ts';
import { findSpot, freshGame } from '../dev/test-fixtures.ts';
import { zNearest } from '../units/z-nearest.ts';
import { computeFlow, fDist } from '../world/flow.ts';
import { zDamageArea } from '../zombies/zombie-damage.ts';
import { Z, zIndex, zSpawn } from '../zombies/zombies.ts';
import { HUMAN } from './faction.ts';

beforeEach(() => freshGame(true));

/** A sleeping, tough zombie of faction f at (x, 0); its row. */
function body(x: number, f: number): number {
  const i = zSpawn(ZTYPE.walker, x, 0, false);
  Z.hp[i] = Z.mhp[i] = 1e6;
  Z.f[i] = f;
  zIndex();
  return i;
}

test('a faction never targets a zombie of its own side', () => {
  const mine = body(40, HUMAN);
  expect(zNearest(40, 0, 5)).toBe(-1);
  const foe = body(41, FACTION.horde);
  expect(zNearest(40, 0, 5)).toBe(foe);
  expect(zNearest(41, 0, 5, FACTION.horde)).toBe(mine);
});

test("a shooter's splash spares its allies", () => {
  const mine = body(40, HUMAN);
  const foe = body(40.5, FACTION.horde);
  expect(zDamageArea(40, 0, 3, 100, 'siege', HUMAN)).toBe(1);
  expect(Z.hp[mine]).toBe(1e6);
  expect(Z.hp[foe]).toBeLessThan(1e6);
});

test('the flow field leads only to buildings of factions the horde is at war with', () => {
  const neutral = placeBuilding('house', ...findSpot('house'), true, FACTION.neutral);
  computeFlow();
  expect(fDist[neutral.cells[0]]).not.toBe(0);
  const mine = placeBuilding('house', ...findSpot('house'), true);
  computeFlow();
  expect(fDist[mine.cells[0]]).toBe(0);
});
