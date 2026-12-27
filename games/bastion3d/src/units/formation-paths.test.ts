// Check long commands in dense ranks, then close each gate or change the owner.
import { expect, test } from 'vitest';
import { freshGame } from '../dev/test-fixtures.ts';
import { FLOW_F, HUMAN } from '../sim/faction.ts';
import { losFree } from '../world/flow.ts';
import { CELL, cellIdx, gBlock, gGate, LAYOUT, N } from '../world/grid.ts';
import { planSquad, squadPaths } from './formation-paths.ts';
import { uOrder } from './unit-orders.ts';
import { type Soldier, uSpawn } from './units.ts';

function route(army: Soldier[]): number {
  uOrder(army, 'patrol', 49.35, 2.25);
  let count = 0;
  for (const s of army) {
    if (!s.path) continue;
    count++;
    let x = s.x;
    let z = s.z;
    for (const [a, b] of s.path) {
      if (!losFree(x, z, a, b, s.f, 0)) throw Error('Walked through the wall');
      x = a;
      z = b;
    }
    if (x !== s.order.x || z !== s.order.z) throw Error('Wrong formation slot');
  }
  return count;
}

test('large orders respect the owning faction at a narrow gate, a layout edit, queues and batch boundaries', () => {
  freshGame(true);
  gBlock.fill(CELL.free);
  gGate.fill(0);
  for (let z = 0; z < N; z++) gBlock[cellIdx(0.5, z - N / 2 + 0.5)] = CELL.building;
  const gate = cellIdx(0.5, 15.5);
  gGate[gate] = 1;
  LAYOUT.ver++;
  const army = Array.from({ length: 591 }, (_, i) => uSpawn('ranger', -16.8 - (i % 25), Math.floor(i / 25) - 12.6));
  expect(route(army)).toBe(army.length);
  const paths = army.map((s) => s.path);
  expect(route(army)).toBe(army.length);
  expect(army.map((s) => s.path)).toEqual(paths);
  for (const s of army) s.f = FLOW_F;
  expect(route(army)).toBe(0);
  gGate[gate] = 2;
  LAYOUT.ver++;
  expect(route(army)).toBe(army.length);
  for (const s of army) s.f = HUMAN;
  expect(route(army)).toBe(0);
  gBlock[gate] = CELL.free;
  LAYOUT.ver++;
  uOrder(army, 'move', 49.35, 2.25);
  const previous = army.map((s) => s.path);
  uOrder(army, 'move', 4, -6, true);
  expect(army.every((s, i) => s.path && s.path === previous[i] && s.qn === 1)).toBe(true);
});

test('a deputy squad keeps every goal and crosses a choke without leaking into player orders', () => {
  freshGame(true);
  gBlock.fill(CELL.free);
  gGate.fill(0);
  for (let i = -26; i <= 26; i++) if (i !== 12) gBlock[cellIdx(0.5, i + 0.5)] = CELL.building;
  LAYOUT.ver++;
  const army = Array.from({ length: 160 }, (_, i) => uSpawn('ranger', -8.5 - (i % 16), (i >> 4) - 4.5));
  planSquad(army.length, () => {
    expect(squadPaths).toBeDefined();
    for (const s of army) {
      uOrder([s], 'patrol', -s.x, s.z);
      expect(s.order.kind).toBe('patrol');
      expect(s.order.x).toBe(-s.x);
    }
  });
  expect(squadPaths).toBeUndefined();
  for (const s of army) {
    expect(s.path?.at(-1)).toEqual([-s.x, s.z]);
    let x = s.x;
    let z = s.z;
    for (const [a, b] of s.path ?? []) {
      expect(losFree(x, z, a, b, s.f)).toBe(true);
      x = a;
      z = b;
    }
  }
  expect(() =>
    planSquad(army.length, () => {
      throw Error('abort');
    }),
  ).toThrow('abort');
  expect(squadPaths).toBeUndefined();
  planSquad(3, () => {
    uOrder([army[0]], 'move', -6, 4);
    expect(army[0].path?.at(-1)).toEqual([-6, 4]);
  });
});
