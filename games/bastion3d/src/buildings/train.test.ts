// rallyTarget: a followed soldier gives its live position without allocating; a dead one falls back to the stored
// point. queueLeft: the queue's hover note says when each entry comes out.
import { expect, test } from 'vitest';
import { UDEF } from '../data/units.ts';
import { freeNearFp, freshGame } from '../dev/test-fixtures.ts';
import { G } from '../sim/game-state.ts';
import { SOL, uSpawn } from '../units/units.ts';
import { type Building, placeBuilding } from './buildings.ts';
import { queueLeft, rallyTarget, trainStep } from './train.ts';

function barracks(): Building {
  return placeBuilding('barracks', ...freeNearFp('barracks', 12, 0), true);
}

test('rallyTarget follows a live soldier, falls back to the stored point when it dies', () => {
  freshGame();
  const b = barracks();
  const s = uSpawn('ranger', 10, 20);
  b.rally = [1, 2];
  b.rallyUnit = s.id;
  s.x = 33;
  s.z = 44;
  expect(rallyTarget(b)).toEqual([33, 44]);
  s.alive = false;
  expect(rallyTarget(b)).toEqual([1, 2]);
  b.rallyUnit = null;
  b.rally = null;
  expect(rallyTarget(b)).toBeNull();
});

test('rallyTarget on a followed soldier allocates under 4 KB over 10k calls', () => {
  freshGame();
  const b = barracks();
  const s = uSpawn('ranger', 10, 20);
  b.rallyUnit = s.id;
  expect(SOL.includes(s)).toBe(true);
  const hit = rallyTarget(b);
  expect(hit).toEqual([s.x, s.z]);
  let sink = 0;
  // count hits (small ints) rather than summing coordinates: an unoptimized test loop boxes each double sum, and under
  // load (the full suite) the optimizing compiler can lag past all rounds
  for (let i = 0; i < 5000; i++) if (rallyTarget(b) === hit) sink++;
  let least = Number.POSITIVE_INFINITY;
  for (let r = 0; r < 8; r++) {
    globalThis.gc?.();
    const before = process.memoryUsage().heapUsed;
    for (let i = 0; i < 10000; i++) if (rallyTarget(b) === hit) sink++;
    least = Math.min(least, process.memoryUsage().heapUsed - before);
  }
  expect(sink).toBeGreaterThan(0);
  expect(least).toBeLessThan(4096);
});

test('queueLeft says when each queued soldier comes out, and the second one does', () => {
  freshGame();
  const b = barracks();
  b.queue.push('ranger', 'ranger');
  b.qt = 2;
  const bt = UDEF.ranger.bt;
  expect(queueLeft(b, 0)).toBeCloseTo((bt - 2) / G.rules.buildSpeed);
  const left = queueLeft(b, 1);
  expect(left).toBeCloseTo((2 * bt - 2) / G.rules.buildSpeed);
  const dt = 0.05;
  let t = 0;
  while (b.queue.length && t < left + 1) {
    trainStep(dt);
    t += dt;
  }
  expect(b.queue).toHaveLength(0);
  expect(Math.abs(t - left)).toBeLessThan(dt * 1.5);
});
