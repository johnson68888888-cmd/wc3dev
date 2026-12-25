// Whoever strikes from afar stops at the wall's face and hits what stands there.

import { expect, test } from 'vitest';
import { bDestroy, placeBuilding } from '../buildings/buildings.ts';
import { SPECIAL_STATS } from '../data/foe-stats.ts';
import { guardOffset, ZOMBIE, ZRANK, ZTYPE } from '../data/zombies.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { E, EV } from '../sim/events.ts';
import { solIndex } from '../units/soldier-grid.ts';
import { uSpawn } from '../units/units.ts';
import { siegeMark } from './siege-cast.ts';
import { zUpdate } from './zombie-step.ts';
import { Z, zSpawn } from './zombies.ts';

test.each([[ZRANK.father, SPECIAL_STATS.father.range]])(
  'rank %i stops at the wall face, winds up and hits the same point',
  (rank, range) => {
    freshGame(true);
    const b = placeBuilding('barracks', 0, 16, true);
    const edge = b.x + b.def.w / 2;
    const x = edge + range - 0.05;
    const i = zSpawn(ZTYPE.fat, x, b.z);
    Z.rank[i] = rank;
    Z.think[i] = 0;
    const t = SPECIAL_STATS.father.rate * (ZOMBIE.hitAt - guardOffset(rank, Z.vr[i]));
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
  },
);

test('a caster facing a wall stops outside it instead of hitting the soldier behind it', () => {
  freshGame(true);
  const wall = placeBuilding('swall', 0.5, 16.5, true);
  const i = zSpawn(ZTYPE.fat, wall.x, wall.z + 5);
  Z.rank[i] = ZRANK.father;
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
