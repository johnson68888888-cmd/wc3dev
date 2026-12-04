// Tests: fixed-step loop runs whole steps, keeps the remainder as alpha, caps catch-up.
import { expect, it } from 'vitest';
import { createStepLoop } from './step-loop.ts';

it('runs whole steps and carries the remainder', () => {
  const loop = createStepLoop(20);
  const steps: number[] = [];
  expect(loop.advance(0.12, (_dt, s) => steps.push(s))).toBe(2);
  expect(loop.alpha).toBeCloseTo(0.4);
  loop.advance(0.03, (_dt, s) => steps.push(s));
  expect(steps).toEqual([0, 1, 2]);
  expect(loop.step).toBe(3);
});

it('caps catch-up after a stall', () => {
  const loop = createStepLoop(20, 4);
  expect(loop.advance(10, () => {})).toBe(4);
  expect(loop.alpha).toBeLessThan(1);
});
