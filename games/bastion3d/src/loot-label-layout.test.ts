// Vitest: overlapping ground loot plates stack cleanly upward without touching; separated plates stay put.
import { expect, test } from 'vitest';
import { stackLootLabels } from './loot-label-layout.ts';

test('plates at the same screen point stack cleanly by h px, while distant plates stay untouched', () => {
  const xs = new Float32Array([500, 505, 502, 900]);
  const ys = new Float32Array([300, 300, 298, 300]);
  const order = new Int32Array(4);
  stackLootLabels(xs, ys, 4, 130, 28, order);
  const nearY = [ys[0], ys[1], ys[2]].sort((a, b) => a - b);
  expect(nearY[2] - nearY[1]).toBeGreaterThanOrEqual(28);
  expect(nearY[1] - nearY[0]).toBeGreaterThanOrEqual(28);
  expect(ys[3]).toBe(300);
});
