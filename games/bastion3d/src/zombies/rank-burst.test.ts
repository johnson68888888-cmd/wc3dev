// Matriarch range, attack timing and collateral. Check the priest with the same victim spacing.
import { expect, test } from 'vitest';
import { guardOffset, RANK_BURST, ZOMBIE, ZRANK, ZT, ZTYPE } from '../data/zombies.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { E, EV } from '../sim/events.ts';
import { uSpawn } from '../units/units.ts';
import { zUpdate } from './zombie-step.ts';
import { Z, zSpawn } from './zombies.ts';

test.each([ZRANK.leader, ZRANK.champion])('rank %i strikes the main target once, splashes inside only', (rank) => {
  freshGame(true);
  const web = rank === ZRANK.leader;
  const spec = web ? RANK_BURST.silk : RANK_BURST.seal;
  const i = zSpawn(ZTYPE.fat, 0, 10);
  Z.rank[i] = rank;
  const z = 10 + (web ? RANK_BURST.silk.range - 0.2 : 1.5);
  const s = uSpawn('guardsman', 0, z);
  const near = uSpawn('guardsman', spec.radius - 0.1, z);
  const far = uSpawn('guardsman', -spec.radius - 0.1, z);
  const hp = s.hp;
  Z.think[i] = 10;
  Z.tgt[i] = s.slot;
  const t = ZT[ZTYPE.fat].atk * (ZOMBIE.hitAt - guardOffset(rank, Z.vr[i]));
  for (let j = 0; j < Math.floor(t / 0.05); j++) zUpdate(0.05);
  expect(s.hp).toBe(hp);
  EV.clear();
  zUpdate(0.05);
  expect(s.hp).toBeLessThan(hp);
  expect(hp - near.hp).toBeCloseTo((hp - s.hp) * spec.share);
  expect(far.hp).toBe(hp);
  const k = EV.kind.slice(0, EV.n).indexOf(E.rankStrike);
  expect(k).toBeGreaterThanOrEqual(0);
  expect(EV.z[k]).toBeCloseTo(z);
});
test('matriarch must move when the soldier is beyond silk range', () => {
  freshGame(true);
  const i = zSpawn(ZTYPE.fat, 0, 10);
  Z.rank[i] = ZRANK.leader;
  const s = uSpawn('ranger', 0, 10 + RANK_BURST.silk.range + 0.3);
  Z.think[i] = 10;
  Z.tgt[i] = s.slot;
  zUpdate(0.05);
  expect(Z.vz[i]).toBeGreaterThan(0);
});
