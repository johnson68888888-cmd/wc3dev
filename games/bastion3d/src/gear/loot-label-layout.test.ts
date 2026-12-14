// Vitest: invariant-order ground loot stacking separates overlapping plates using real per-plate widths, never swaps
// order on small Y jitter, and respects horizontal hysteresis padding.
import { expect, test } from 'vitest';
import { stackLootLabels } from './loot-label-layout.ts';

test('overlapping plates stack cleanly by h px while non-overlapping narrow plates stay side-by-side', () => {
  const xs = new Float32Array([500, 505, 502, 615]);
  const ys = new Float32Array([300, 300, 298, 300]);
  const ws = new Float32Array([100, 100, 100, 100]);
  const pads = new Float32Array([0, 0, 0, 0]);
  stackLootLabels(xs, ys, ws, pads, 4, 28);
  expect(ys[0]).toBe(300);
  expect(ys[1]).toBe(272);
  expect(ys[2]).toBe(244);
  // 115 px apart > (100 + 100) / 2 = 100 px: stays untouched beside the stack
  expect(ys[3]).toBe(300);
});

test('small vertical jitter never swaps plate order because stacking follows caller invariant order', () => {
  const run = (y0: number, y1: number): [number, number] => {
    const xs = new Float32Array([500, 502]);
    const ys = new Float32Array([y0, y1]);
    const ws = new Float32Array([120, 120]);
    const pads = new Float32Array([0, 0]);
    stackLootLabels(xs, ys, ws, pads, 2, 28);
    return [ys[0] as number, ys[1] as number];
  };
  const [a0, b0] = run(300, 301);
  const [a1, b1] = run(301, 300);
  // plate 0 always stays anchored and plate 1 always stays directly above it
  expect(b0).toBeLessThan(a0);
  expect(b1).toBeLessThan(a1);
  expect(Math.abs(a1 - a0)).toBeLessThanOrEqual(1);
  expect(Math.abs(b1 - b0)).toBeLessThanOrEqual(1);
});

test('horizontal hysteresis pad keeps an already-lifted plate stacked across 1 px boundary jitter', () => {
  const xs = new Float32Array([500, 604]);
  const ys = new Float32Array([300, 300]);
  const ws = new Float32Array([100, 100]);
  const noPad = new Float32Array([0, 0]);
  stackLootLabels(xs, ys, ws, noPad, 2, 28);
  expect(ys[1]).toBe(300);

  const ysPad = new Float32Array([300, 300]);
  const withPad = new Float32Array([0, 10]);
  stackLootLabels(xs, ysPad, ws, withPad, 2, 28);
  expect(ysPad[1]).toBe(272);
});
