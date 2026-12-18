// Acid flight, eligible waves and crowd caps.
import { expect, test } from 'vitest';
import { placeBuilding } from '../buildings/buildings.ts';
import { SPITTER, ZRANK, ZTYPE } from '../data/zombies.ts';
import { freshGame, runSim } from '../dev/test-fixtures.ts';
import { G } from '../sim/game-state.ts';
import { P, PERCH_SOURCE } from '../units/proj-store.ts';
import { uSpawn } from '../units/units.ts';
import { trySpitter } from './spitter.ts';
import { zDamage } from './zombie-damage.ts';
import { Z, zSpawn } from './zombies.ts';

test('acid clears a stone wall and hurts the soldier only on impact', () => {
  freshGame(true);
  const wall = placeBuilding('swall', 0, 9, true);
  const u = uSpawn('ranger', 0.5, 5.5);
  u.cd = 99;
  const i = zSpawn(ZTYPE.walker, 0.5, 13.5, true);
  Z.rank[i] = ZRANK.spitter;
  Z.think[i] = 0;
  expect(runSim(2, () => P.n > 0 && P.own[0] === PERCH_SOURCE.acid && P.t[0] > 0.4)).toBe(true);
  expect(P.y[0] - P.sy[0]).toBeGreaterThan(1);
  expect(u.hp).toBe(u.def.hp);
  expect(runSim(0.7, () => u.hp < u.def.hp)).toBe(true);
  expect(wall.hp).toBe(wall.mhp);
});
test('a spitter facing only a wall never attacks the building', () => {
  freshGame(true);
  const wall = placeBuilding('swall', 0, 9, true);
  const i = zSpawn(ZTYPE.walker, 0.5, 10.2, true);
  Z.rank[i] = ZRANK.spitter;
  runSim(5);
  expect(wall.hp).toBe(wall.mhp);
  expect(P.n).toBe(0);
});
test('hard wave five first allows 40 light acid walkers', () => {
  freshGame(true);
  let n = 0;
  for (let k = 0; k < 1500; k++) {
    const i = zSpawn(ZTYPE.walker, 10, 11, true);
    G.diff = 1;
    expect(trySpitter(i, 5)).toBe(false);
    G.diff = 1.5;
    expect(trySpitter(i, 4)).toBe(false);
    if (trySpitter(i, 5)) {
      n++;
      expect(Z.hp[i]).toBe(90);
      zDamage(i, 10, 'pierce');
      expect(Z.hp[i]).toBe(70);
    }
  }
  expect(n).toBe(SPITTER.max);
});
