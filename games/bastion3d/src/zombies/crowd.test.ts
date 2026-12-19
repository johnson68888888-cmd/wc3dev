// The crowd kernel's lists in a running siege: exactly the bodies that overlap, for every active zombie but the boss.
import { expect, it } from 'vitest';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { siege, siegeStep } from '../dev/siege-fixture.ts';
import { crowd, crowdBegin, crowdRows, SEP_R } from './crowd.ts';
import { Z, ZSTATE, zGather, zHitD2, zHits, zIndex } from './zombies.ts';

function overlapping(i: number): number[] {
  const rad = ZT[Z.type[i]].rad;
  const n = zGather(Z.x[i], Z.z[i], rad + SEP_R);
  const out: number[] = [];
  for (let k = 0; k < n; k++) {
    const j = zHits()[k];
    const both = rad + ZT[Z.type[j]].rad;
    if (j !== i && Z.state[j] !== ZSTATE.dying && zHitD2()[k] < both * both) out.push(j);
  }
  return out;
}

it('lists the living bodies each active zombie overlaps', () => {
  siege();
  for (let i = 0; i < 300; i++) siegeStep();
  Z.state[3] = ZSTATE.dying;
  Z.type[4] = ZTYPE.boss;
  zIndex();
  crowdBegin();
  expect(crowdRows).toBe(Z.n);
  let found = 0;
  for (let i = 0; i < Z.n; i++) {
    if (Z.state[i] !== ZSTATE.active || Z.type[i] === ZTYPE.boss) {
      expect(crowd.qx[i]).toBeNaN();
      continue;
    }
    const list = [...crowd.hits.subarray(crowd.at[i], crowd.at[i + 1])];
    expect(list).toEqual(overlapping(i));
    found += list.length;
  }
  expect(found).toBeGreaterThan(1000);
});
