// The early-stop cursor must preserve the result of a full counting-sort scan, even after positions change.
import { rng } from '@wc3dev/core';
import { expect, test } from 'vitest';
import { ZOMBIE, ZRANK, ZT, ZTYPE } from '../data/zombies.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { canHit, FLOW_F, HUMAN, SUPPORT_F } from '../sim/faction.ts';
import { MAX_RAD, Z, ZSTATE, zClear, zGather, zHitD2, zHits, zIndex, zSpawn } from '../zombies/zombies.ts';
import { zFocus, zNearest, zNearestExcept } from './z-nearest.ts';

const accepted = (i: number): boolean => Z.x[i] >= -10 && i % 7 !== 3;

function reference(x: number, z: number, r: number, skip: number, side: number): number {
  const n = zGather(x, z, r + MAX_RAD);
  let best = -1;
  let score = Number.POSITIVE_INFINITY;
  for (let j = 0; j < n; j++) {
    const i = zHits()[j];
    if (i === skip || !canHit(side, Z.f[i]) || Z.state[i] === ZSTATE.dying || !accepted(i)) continue;
    const d = Math.sqrt(zHitD2()[j]) - ZT[Z.type[i]].rad;
    if (d > r) continue;
    const s = Z.state[i] === ZSTATE.dormant ? d * ZOMBIE.dormantFar + ZOMBIE.dormantAdd : d;
    if (s < score) {
      best = i;
      score = s;
    }
  }
  return best;
}

test('soldiers agree with a full scan in a mixed crowd, with filters, dead rows and displaced enemies', () => {
  freshGame(true);
  zClear();
  const rand = rng(8);
  const point = (): number => rand() * 50 - 25;
  for (let j = 0; j < 1000; j++) {
    const i = zSpawn(
      ([ZTYPE.walker, ZTYPE.runner, ZTYPE.fat, ZTYPE.boss] as const)[j % 4],
      point(),
      point(),
      j % 5 !== 0,
    );
    if (j % 9 === 0) Z.state[i] = ZSTATE.dying;
    if (j % 11 === 0) Z.f[i] = SUPPORT_F;
  }
  zIndex();
  for (let i = 0; i < Z.n; i += 7) Z.x[i] = point();
  Z.n -= 10;
  for (let j = 0; j < 650; j++) {
    const x = point();
    const z = point();
    const r = [0, 0.5, 2, 6, 13.5, 24, 30, 50][j % 8];
    const skip = Math.floor(rand() * Z.n);
    const f = j % 3 ? HUMAN : FLOW_F;
    expect(zNearestExcept(x, z, r, skip, accepted, f)).toBe(reference(x, z, r, skip, f));
  }
});

test('ties keep cell order even if the current row was visited first, focus still overrides distance once', () => {
  freshGame(true);
  zClear();
  const early = zSpawn(ZTYPE.walker, 0, -2);
  const sameRow = zSpawn(ZTYPE.walker, 2, 0);
  const far = zSpawn(ZTYPE.walker, 16, 0);
  Z.rank[far] = ZRANK.breaker;
  zIndex();
  expect(zNearest(0, 0, 20)).toBe(early);
  expect(zNearestExcept(0, 0, 20, early)).toBe(sameRow);
  zFocus(true, true);
  expect(zNearest(0, 0, 20)).toBe(far);
  expect(zNearest(0, 0, 20)).toBe(early);
});
