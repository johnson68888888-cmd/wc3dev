// Stone breaker wave cap, contact and radial building damage.
import { expect, test } from 'vitest';
import { placeBuilding } from '../buildings/buildings.ts';
import { ZRANK, ZTYPE } from '../data/zombies.ts';
import { freshGame, runSim } from '../dev/test-fixtures.ts';
import { bloatStep } from './bloat.ts';
import { tryBreaker } from './breaker.ts';
import { zKill } from './zombie-damage.ts';
import { Z, zSpawn } from './zombies.ts';

test('stone breaker burst hits a stone wall once and cannot reach beyond 2.5 m', () => {
  freshGame(true);
  const near = placeBuilding('swall', 0, 9, true);
  const far = placeBuilding('swall', 1, 9, true);
  const i = zSpawn(ZTYPE.fat, 0.5, 12.5, true);
  Z.rank[i] = ZRANK.breaker;
  zKill(i);
  bloatStep();
  expect(near.mhp - near.hp).toBeCloseTo(660);
  expect(far.hp).toBe(far.mhp);
});

test('a breaker making contact destroys itself before its first melee swing', () => {
  freshGame(true);
  const gate = placeBuilding('gate', 0, 8, true);
  const i = zSpawn(ZTYPE.fat, gate.x, gate.z, true);
  Z.rank[i] = ZRANK.breaker;
  expect(runSim(0.25, () => gate.hp < gate.mhp)).toBe(true);
  const hp = gate.hp;
  expect(hp).toBeLessThan(1000);
  runSim(1);
  expect(gate.hp).toBe(hp);
});

test('wave six stone breakers respect both the live one-percent and twelve caps', () => {
  freshGame(true);
  let n = 0;
  for (let k = 1; k <= 1400; k++) {
    const i = zSpawn(ZTYPE.fat, 40, 40, true);
    expect(tryBreaker(i, 5)).toBe(false);
    const hp = Z.hp[i];
    if (tryBreaker(i, 6)) {
      n++;
      expect(Z.hp[i]).toBeCloseTo(hp * 1.5);
    }
    expect(n * 100).toBeLessThanOrEqual(k);
  }
  expect(n).toBe(12);
});
