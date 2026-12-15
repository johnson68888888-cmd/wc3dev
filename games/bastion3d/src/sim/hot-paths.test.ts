// Exercise the optimized early exits when cached counts lag or candidates tie.
import { expect, test } from 'vitest';
import { ZTYPE } from '../data/zombies.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { zNearest, zNearestScan } from '../units/z-nearest.ts';
import { pileBegin, pileSpeed } from '../zombies/corpse-pile.ts';
import { noiseAt, noiseWake } from '../zombies/noise.ts';
import { Z, ZS, ZSTATE, zIndex, zSpawn } from '../zombies/zombies.ts';
import { SIM_HZ } from './sim.ts';

test('equal scores keep the first hit and skip all later reach tests', () => {
  freshGame(true);
  for (let k = 0; k < 8; k++) zSpawn(ZTYPE.walker, 4, 2, true);
  zIndex();
  const first = zNearest(4, 0, 10);
  expect(first).toBeGreaterThanOrEqual(0);
  const seen: number[] = [];
  expect(
    zNearestScan(-1, null, (i) => {
      seen.push(i);
      return true;
    }),
  ).toBe(first);
  expect(seen).toEqual([first]);
  expect(zNearestScan(-1, null, (i) => i !== first)).not.toBe(first);
});

test('a quiet volley is discarded and a new sleeper hears the next one before the census', () => {
  freshGame(true);
  noiseAt(4, 2, 1);
  noiseWake();
  const i = zSpawn(ZTYPE.walker, 4, 2, false);
  ZS.dormant = 0;
  zIndex();
  noiseWake();
  expect(Z.wakeT[i]).toBe(0);
  noiseAt(4, 2, 1);
  noiseWake();
  expect(Z.wakeT[i]).toBeGreaterThan(0);
});

test('empty piles no longer slow a crowd after the last corpse disappears', () => {
  freshGame(true);
  const i = zSpawn(ZTYPE.walker, 4, 2, true);
  const j = zSpawn(ZTYPE.walker, 4, 2, true);
  Z.state[j] = ZSTATE.dying;
  pileBegin(1 / SIM_HZ);
  expect(pileSpeed(i)).toBeLessThan(1);
  Z.n--;
  pileBegin(1 / SIM_HZ);
  expect(pileSpeed(i)).toBe(1);
});
