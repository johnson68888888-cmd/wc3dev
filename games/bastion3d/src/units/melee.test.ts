// Melee and obstacles: a zombie and a melee unit on opposite sides of a building must not push at it for good, nor at
// trees.

import { beforeEach, expect, test } from 'vitest';
import { placeBuilding } from '../buildings/buildings.ts';
import { foeRow } from '../data/foes.ts';
import { guardOffset, guardReach, ZOMBIE, ZRANK, ZT, ZTYPE } from '../data/zombies.ts';
import { dummy, freshGame, openGround, runSim } from '../dev/test-fixtures.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import type { ZombieId } from '../sim/ids.ts';
import { seedSim } from '../sim/sim-rng.ts';
import { computeFlow } from '../world/flow.ts';
import { CELL, cellIdx, gBlock } from '../world/grid.ts';
import { Z } from '../zombies/zombies.ts';
import { meleeNearest } from './melee.ts';
import { uSpawn } from './units.ts';

const X = (): number => G.campX + 24.5;
const ZZ = (): number => G.campZ + 0.5;

beforeEach(() => {
  freshGame(true);
  openGround(X(), ZZ(), 12);
  computeFlow();
});

test.each([
  ['blademaster', ZTYPE.runner, ZRANK.elite, 1.27],
  ['lichking', ZTYPE.fat, ZRANK.elite, 1.4],
] as const)(
  '%s plants before striking, and the opposing guard connects at its scaled reach',
  (key, type, rank, scale) => {
    seedSim(8); // exercise a connecting strike, not a runner dodge
    const s = uSpawn(key, X(), ZZ() - 3);
    s.yaw = 0;
    s.cd = 0;
    const i = dummy(X(), ZZ() + 3, type);
    Z.sc[i] = scale;
    Z.rank[i] = rank;
    Z.vr[i] = 0.54;
    const base = ZT[type];
    const gap = () => Math.hypot(s.x - Z.x[i], s.z - Z.z[i]);
    const range = guardReach(rank, scale, base.rad);
    expect(runSim(2, () => s.mode === ANIM.attack)).toBe(true);
    expect(Z.hp[i]).toBe(Z.mhp[i]);
    expect(s.cd).toBeGreaterThan(0.25);
    expect(runSim(1, () => s.shotT === 0)).toBe(true);
    expect(Z.hp[i]).toBeLessThan(Z.mhp[i]);
    expect(gap()).toBeLessThanOrEqual(s.def.range + base.rad);
    expect(runSim(2, () => s.hp < s.def.hp)).toBe(true);
    expect(gap()).toBeGreaterThan(range - 0.43);
    expect(gap()).toBeLessThanOrEqual(range);
    const { rate } = foeRow(type, rank, 0);
    const phase = (Z.mt[i] / rate + guardOffset(rank, Z.vr[i])) % 1;
    expect(phase).toBeGreaterThan(ZOMBIE.hitAt - 0.001);
    expect(phase).toBeLessThan(ZOMBIE.hitAt + 0.05 / rate + 0.001);
  },
);

test('a zombie with a building between it and its target hits the building', () => {
  const b = placeBuilding('saw', X(), ZZ(), true);
  const s = uSpawn('guardsman', X(), ZZ() - 2.4);
  s.hp = 1e6;
  dummy(X(), ZZ() + 2.2);
  expect(runSim(6, () => b.hp < b.mhp)).toBe(true);
});

test('a melee unit ordered onto a zombie behind a building walks round and hits it', () => {
  const b = placeBuilding('saw', X(), ZZ(), true);
  b.hp = b.mhp = 1e6;
  const s = uSpawn('guardsman', X(), ZZ() - 2.4);
  s.hp = 1e6;
  const i = dummy(X(), ZZ() + 2.2);
  expect(command({ t: 'attack', ids: [s.id], zid: Z.id[i] as ZombieId })).toBe('');
  expect(runSim(15, () => Z.hp[i] < Z.mhp[i])).toBe(true);
});

test('melee units do not pick a zombie behind trees; a clear one is picked', () => {
  const s = uSpawn('guardsman', X(), ZZ());
  for (let d = -6; d <= 6; d++) gBlock[cellIdx(X() + d, ZZ() + 2)] = CELL.tree;
  dummy(X(), ZZ() + 4, ZTYPE.walker);
  expect(meleeNearest(s, 7)).toBe(-1);
  const open = dummy(X(), ZZ() - 4, ZTYPE.walker);
  expect(meleeNearest(s, 7)).toBe(open);
});
