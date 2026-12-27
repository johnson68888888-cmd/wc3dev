// The crowd kernel's lists in a running siege: exactly the bodies that overlap, for every active zombie but the boss.
import { expect, it } from 'vitest';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { siege, siegeStep } from '../dev/siege-fixture.ts';
import { freshGame, openGround } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { crowdBegin, crowdRows } from './crowd.ts';
import { zombieMove } from './zombie-move.ts';
import { crowd, SEP_R, Z, ZSTATE, zGather, zHitD2, zHits, zIndex, zSpawn } from './zombies.ts';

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
  for (let i = Z.n - 1; i >= 0; i--) {
    if (Z.state[i] !== ZSTATE.active || Z.type[i] === ZTYPE.boss) {
      expect(crowd.qx[i]).toBeNaN();
      continue;
    }
    const row = crowd.row(i);
    const list = [...crowd.overlaps.subarray(crowd.at[row], crowd.at[row + 1])];
    expect(list).toEqual(overlapping(i));
    found += list.length;
  }
  expect(found).toBeGreaterThan(1000);
});

it('a walker past the packed overlap budget takes the same push as one inside it', () => {
  freshGame(true);
  openGround(0, 10, 4);
  const count = Math.ceil(Math.sqrt(crowd.overlaps.length)) + 4;
  for (let i = 0; i < count; i++) zSpawn(ZTYPE.walker, 0, 10, true);
  const shove = (i: number) => {
    Z.x[i] = 0.2;
    zIndex();
    crowdBegin();
    expect(crowd.qx[0]).toBe(Z.x[0]);
    expect(crowd.qx[count - 1]).toBe(Z.x[count - 1]);
    const row = crowd.row(i);
    expect(crowd.at[row + 1] - crowd.at[row]).toBe(count - 1);
    zombieMove(i, 1 / SIM_HZ, ZT[ZTYPE.walker]);
    const result = Z.x[i];
    Z.x[i] = 0;
    return result;
  };
  const first = shove(0);
  expect(first).toBeGreaterThan(Math.fround(0.2));
  expect(shove(count - 1)).toBe(first);
});

it('loading while paused restores the query snapshot before any simulation step', () => {
  freshGame(true);
  zSpawn(ZTYPE.walker, 3, 10, true);
  const save = saveGame();
  Z.x[0] = -10;
  zIndex();
  expect(zGather(3, 10, 1)).toBe(0);
  loadGame(save);
  expect(zGather(3, 10, 1)).toBe(1);
  expect(zHits()[0]).toBe(0);
});
