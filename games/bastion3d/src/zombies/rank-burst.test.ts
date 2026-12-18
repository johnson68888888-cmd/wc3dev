// Matriarch range, attack timing and collateral. Check the priest with the same victim spacing.
import { expect, test } from 'vitest';
import { bDestroy, placeBuilding } from '../buildings/buildings.ts';
import { FATHER } from '../data/father.ts';
import { guardOffset, RANK_BURST, ZOMBIE, ZRANK, ZT, ZTYPE } from '../data/zombies.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { E, EV } from '../sim/events.ts';
import { solIndex } from '../units/soldier-grid.ts';
import { uSpawn } from '../units/units.ts';
import { siegeMark } from './siege-cast.ts';
import { zUpdate } from './zombie-step.ts';
import { Z, zSpawn } from './zombies.ts';

test.each([ZRANK.leader, ZRANK.champion])('rank %i strikes the main target once, splashes inside only', (rank) => {
  freshGame(true);
  const web = rank === ZRANK.leader;
  const spec = web ? RANK_BURST.silk : RANK_BURST.seal;
  const i = zSpawn(ZTYPE.fat, 0, 10);
  Z.rank[i] = rank;
  const z = 10 + (web ? RANK_BURST.silk.range - 0.2 : RANK_BURST.seal.range - 0.2);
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

test.each([
  [ZRANK.champion, RANK_BURST.seal.range],
  [ZRANK.leader, RANK_BURST.silk.range],
  [ZRANK.father, FATHER.range],
])('rank %i stops at the wall face, winds up and hits the same point', (rank, range) => {
  freshGame(true);
  const b = placeBuilding('barracks', 0, 16, true);
  const edge = b.x + b.def.w / 2;
  const x = edge + range - 0.05;
  const i = zSpawn(ZTYPE.fat, x, b.z);
  Z.rank[i] = rank;
  Z.think[i] = 0;
  const t = ZT[ZTYPE.fat].atk * (ZOMBIE.hitAt - guardOffset(rank, Z.vr[i]));
  const hp = b.hp;
  for (let k = 1; k * 0.05 < t - 1e-6; k++) zUpdate(0.05);
  expect(siegeMark(i)).toBe(b);
  expect(b.hp).toBe(hp);
  EV.clear();
  zUpdate(0.05);
  expect(b.hp).toBeLessThan(hp);
  expect(Z.x[i]).toBeCloseTo(x);
  expect(Z.vx[i]).toBe(0);
  const k = EV.kind.slice(0, EV.n).indexOf(rank === ZRANK.father ? E.fatherStrike : E.rankStrike);
  expect(k).toBeGreaterThanOrEqual(0);
  expect(EV.x[k]).toBeCloseTo(edge);
  expect(EV.z[k]).toBeCloseTo(b.z);
  Z.x[i] = edge + range + 0.3;
  zUpdate(0.05);
  expect(siegeMark(i)).toBeUndefined();
});

test('a caster facing a wall stops outside it instead of hitting the soldier behind it', () => {
  freshGame(true);
  const wall = placeBuilding('swall', 0.5, 16.5, true);
  const i = zSpawn(ZTYPE.fat, wall.x, wall.z + 5);
  Z.rank[i] = ZRANK.champion;
  const victim = uSpawn('ranger', wall.x, wall.z - 1);
  Z.think[i] = 0;
  solIndex();
  const hp = victim.hp;
  for (let n = 0; n < 22; n++) zUpdate(0.05);
  expect(siegeMark(i)).toBe(wall);
  expect(wall.hp).toBeLessThan(wall.mhp);
  expect(victim.hp).toBe(hp);
  bDestroy(wall);
  zUpdate(0.05);
  expect(siegeMark(i)).toBeUndefined();
  zUpdate(0.05);
  expect(Z.tgt[i]).toBe(victim.slot);
});
