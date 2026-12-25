// The champion of a night wave and the leader of a camp or a nest fight as the prelate and the brood mother; their
// rank goes on deciding health, bounty and names.

import { expect, test } from 'vitest';
import { LEGION_STATS } from '../data/foe-stats.ts';
import { hostType } from '../data/legion.ts';
import { ZRANK, ZT, ZTYPE } from '../data/zombies.ts';
import { freshGame, runSim } from '../dev/test-fixtures.ts';
import { zombieName } from '../hud/zombie-name.ts';
import { G } from '../sim/game-state.ts';
import { uHalt } from '../units/unit-orders.ts';
import { uSpawn } from '../units/units.ts';
import { makeElite } from './zombie-power.ts';
import { Z, zSpawn } from './zombies.ts';

test.each([
  [ZRANK.champion, 'C01'],
  [ZRANK.leader, 'C02'],
])('rank %i fights as %s and lands every one of its moves', (rank, id) => {
  freshGame(true);
  const i = zSpawn(ZTYPE.fat, 0, 10, true);
  makeElite(i, rank);
  expect(hostType(Z.host[i])?.id).toBe(id);
  expect(Z.rank[i]).toBe(rank);
  Z.hp[i] = Z.mhp[i] = 1e9;
  const men = [-1, 0, 1].map((dx) => uSpawn('guardsman', dx, 15));
  uHalt(men, 'hold');
  for (const s of men) s.hp = 1e9;
  const state = G.cohorts[Z.id[i]];
  for (let k = 0; k < 4; k++) {
    // only move k is ready, and he comes from afar: two of them are not for those within reach
    state.ready = [0, 1, 2, 3].map((j) => (j === 0 || j === k ? 0 : Number.MAX_VALUE));
    Z.x[i] = Z.yaw[i] = 0;
    Z.z[i] = 8;
    men.forEach((s, j) => {
      s.x = j - 1;
      s.z = 15;
    });
    const hp = men.reduce((sum, s) => sum + s.hp, 0);
    expect(runSim(12, () => state.move === k)).toBe(true);
    runSim(3);
    expect(men.reduce((sum, s) => sum + s.hp, 0)).toBeLessThan(hp);
  }
});

test('a champion keeps the health of its rank', () => {
  freshGame(true);
  const i = zSpawn(ZTYPE.fat, 0, 10);
  const was = Z.mhp[i];
  makeElite(i, ZRANK.champion);
  expect(Z.mhp[i]).toBeCloseTo((was / ZT[ZTYPE.fat].hp) * LEGION_STATS.C01.hp);
  expect(zombieName(i)).toBe(LEGION_STATS.C01.name);
  expect(ZT[Z.type[i]].hp).toBeGreaterThan(0);
});
