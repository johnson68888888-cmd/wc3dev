// Camp guards take a detour, notice edits to their route and settle after an alarm near the growing base.
import { expect, test } from 'vitest';
import { bDestroy, placeBuilding } from '../buildings/buildings.ts';
import { CAMPS } from '../data/camps.ts';
import { ZOMBIE, ZTYPE } from '../data/zombies.ts';
import { freshGame, runSim } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { E, EV } from '../sim/events.ts';
import { CAMP_F } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { computeFlow, fDist } from '../world/flow.ts';
import { blockedAt, cellIdx, cellX, cellZ } from '../world/grid.ts';
import { guardNext } from './guard-flow.ts';
import { Z, ZSTATE, zIndex, zSpawn, zWake } from './zombies.ts';

const x = 5.5;
const z = 7.5;
function start(): void {
  freshGame(true);
  Object.assign(G.camps[0], { x, z, tier: 0 });
}

function guard(dx: number): number {
  const i = zSpawn(ZTYPE.walker, x + dx, z, false);
  Z.camp[i] = 1;
  Z.f[i] = CAMP_F;
  zIndex();
  return i;
}

test('the return field detours around a wall and reloads identically during the walk', () => {
  start();
  for (let j = -4; j <= 4; j++) placeBuilding('wall', x + 5, z + j, true);
  const i = guard(10);
  zWake(i);
  runSim(1);
  const snap = saveGame();
  const finish = (): string => {
    let detour = 0;
    let blocked = false;
    runSim(20, undefined, () => {
      detour = Math.max(detour, Math.abs(Z.z[i] - z));
      blocked ||= blockedAt(Z.x[i], Z.z[i]);
    });
    expect(detour).toBeGreaterThan(4);
    expect(blocked).toBe(false);
    expect(Z.state[i]).toBe(ZSTATE.dormant);
    expect(Math.hypot(Z.x[i] - x, Z.z[i] - z)).toBeLessThan(CAMPS.home);
    return stateHash();
  };
  const hash = finish();
  loadGame(snap);
  expect(finish()).toBe(hash);
});

test('a new wall invalidates the cached step and removing it reopens the route', () => {
  start();
  const i = guard(8);
  const straight = guardNext(i);
  expect(straight).toBe(cellIdx(x + 7, z));
  const wall = placeBuilding('wall', x + 7, z, true);
  expect(guardNext(i)).not.toBe(straight);
  bDestroy(wall, true);
  expect(guardNext(i)).toBe(straight);
});

test('a guard pushed beyond the local field can still route back into it', () => {
  start();
  const i = guard(1);
  G.camps[0].x = G.camps[1].x;
  G.camps[0].z = G.camps[1].z;
  expect(Math.abs(G.camps[0].x - Z.x[i])).toBeGreaterThan(CAMPS.alert.r + CAMPS.detour);
  const next = guardNext(i);
  expect(next).toBeGreaterThanOrEqual(0);
  expect(Math.hypot(cellX(next) - Z.x[i], cellZ(next) - Z.z[i])).toBeLessThanOrEqual(Math.SQRT2);
  expect(guardNext(i)).toBe(next);
});

test('a nearby building never wakes guards, and a direct alarm dies out after one relay', () => {
  start();
  const a = guard(0);
  const b = guard(1);
  computeFlow();
  expect(fDist[cellIdx(x, z)]).toBeLessThan(ZOMBIE.wakeFlow);
  let wakes = 0;
  const count = (): void => {
    for (let j = 0; j < EV.n; j++) if (EV.kind[j] === E.zombieWake) wakes++;
  };
  runSim(5, undefined, count);
  expect(wakes).toBe(0);
  zWake(a);
  expect(Z.wakeT[b]).toBeGreaterThan(0);
  runSim(8, undefined, count);
  expect(wakes).toBe(2);
  expect([Z.state[a], Z.state[b]]).toEqual([ZSTATE.dormant, ZSTATE.dormant]);
  expect(Math.max(Z.wakeT[a], Z.wakeT[b])).toBeLessThanOrEqual(0);
});
