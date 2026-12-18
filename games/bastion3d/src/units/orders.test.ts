// Order rules: soldiers walk to the ordered point in formation; blocked points send them to free ground.
import { expect, test } from 'vitest';
import { BLD, placeBuilding } from '../buildings/buildings.ts';
import { findSpot, freeNear, freshGame, runSim } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import type { SoldierId } from '../sim/ids.ts';
import { cellIdx, gBlock } from '../world/grid.ts';
import { SOL, type Soldier, uSpawn } from './units.ts';

const live = (): Soldier[] => SOL.filter((s) => s.alive);
const within = (r: number, x: number, z: number) => (s: Soldier) => Math.hypot(s.x - x, s.z - z) < r;

/** Smallest distance between two live soldiers. */
function minGap(): number {
  const l = live();
  let m = Number.POSITIVE_INFINITY;
  for (let i = 0; i < l.length; i++)
    for (let j = i + 1; j < l.length; j++) m = Math.min(m, Math.hypot(l[i].x - l[j].x, l[i].z - l[j].z));
  return m;
}

function squad(n: number): SoldierId[] {
  freshGame(true);
  for (let i = 0; i < n; i++) uSpawn('ranger', ...freeNear(i - n / 2, 4));
  return live().map((s) => s.id);
}

test('order: a lateral offset uses the normalized direction on a diagonal', () => {
  const ids = squad(2);
  const [x, z] = freeNear(8, -12);
  for (const s of live()) {
    s.x = x - 3;
    s.z = z - 4;
  }
  expect(command({ t: 'order', kind: 'move', ids, x, z })).toBe('');
  expect(live()[0].order.x).toBe(x - 0.65 * 0.8);
  expect(live()[0].order.z).toBe(z + 0.65 * 0.6);
});

test('order: a squad walks to the point and stands in formation, not on one spot', () => {
  const ids = squad(6);
  const [x, z] = freeNear(12, -10);
  expect(command({ t: 'order', kind: 'move', ids, x, z })).toBe('');
  expect(runSim(20, () => live().every(within(3, x, z)))).toBe(true);
  runSim(2);
  expect(minGap()).toBeGreaterThan(0.8);
});

test('order: a point on a building sends the squad to free ground next to it', () => {
  const ids = squad(4);
  const [x, z] = findSpot('house', 8);
  placeBuilding('house', x, z, true);
  expect(BLD.some((b) => b.alive && b.x === x && b.z === z)).toBe(true);
  command({ t: 'order', kind: 'move', ids, x, z });
  expect(runSim(20, () => live().every(within(5, x, z)))).toBe(true);
  runSim(2);
  for (const s of live()) expect(gBlock[cellIdx(s.x, s.z)]).toBe(0);
});

test('order: refused when none of the ids is a live soldier', () => {
  squad(1);
  const id = live()[0].id;
  live()[0].alive = false;
  expect(command({ t: 'order', kind: 'move', ids: [id], x: 5, z: 5 })).not.toBe('');
});

test('order: a mixed squad stands melee nearer the ordered point than its archers', () => {
  freshGame(true);
  for (let i = 0; i < 3; i++) uSpawn('iron', ...freeNear(i - 1, 4));
  for (let i = 0; i < 6; i++) uSpawn('ranger', ...freeNear(i - 3, 6));
  const ids = live().map((s) => s.id);
  const [x, z] = freeNear(12, -10);
  expect(command({ t: 'order', kind: 'move', ids, x, z })).toBe('');
  expect(runSim(30, () => live().every(within(5, x, z)))).toBe(true);
  runSim(2);
  const mean = (melee: boolean): number => {
    const d = live()
      .filter((s) => (s.def.melee === true) === melee)
      .map((s) => Math.hypot(s.x - x, s.z - z));
    return d.reduce((a, b) => a + b, 0) / d.length;
  };
  expect(mean(true)).toBeLessThan(mean(false));
});
