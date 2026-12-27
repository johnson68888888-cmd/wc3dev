// Bounded lag and continuous interpolation, including a paused command during a very slow turn.
import { createStepLoop } from '@wc3dev/core';
import { expect, it } from 'vitest';
import { MAX_FRAME_STEPS } from '../data/settings.ts';
import { BattleClock } from './clock.ts';

it('never predicts future poses or rewinds a partially shown step', () => {
  const loop = createStepLoop();
  const clock = new BattleClock();
  let last = 0;
  let received = 0;
  for (let i = 0; i < 240; i++) {
    clock.advance(loop, 0.017, 1, Number(clock.due));
    if (clock.due && i % 4 === 0) {
      clock.committed(i % 5 === 0 ? 130 : 18, loop.dt);
      received++;
    }
    const fraction = clock.alpha(loop.alpha);
    expect(fraction).toBeGreaterThanOrEqual(0);
    expect(fraction).toBeLessThanOrEqual(1);
    expect(received + fraction).toBeGreaterThanOrEqual(last);
    last = received + fraction;
  }
});

it('keeps a free turn for clicks until normal speed falls two whole steps behind', () => {
  const loop = createStepLoop(20, MAX_FRAME_STEPS);
  const clock = new BattleClock();
  clock.advance(loop, 0.11, 1, 0);
  expect(clock.more).toBe(false);
  clock.advance(loop, 0.05, 1, 1);
  expect(clock.more).toBe(true);
  clock.advance(loop, 0, 0.5, 2);
  expect(clock.more).toBe(false);
  clock.advance(loop, 0, 0, 2);
  clock.committed(105, loop.dt);
  expect(clock.due).toBe(true);
  clock.committed(72, loop.dt);
  expect(clock.due).toBe(false);
});

it('drops excess catch-up work, then lets one in-flight step settle during pause', () => {
  const loop = createStepLoop(20, MAX_FRAME_STEPS);
  const clock = new BattleClock();
  for (let i = 0; i < 9; i++) clock.advance(loop, 0.4, 5, Number(i > 0));
  expect(clock.alpha(loop.alpha)).toBe(1);
  clock.advance(loop, 0, 0, 1);
  expect(clock.due).toBe(true);
  clock.committed(90, loop.dt);
  expect(clock.due).toBe(false);
  clock.advance(loop, 0.012, 1, 0);
  expect(clock.alpha(loop.alpha)).toBeCloseTo(0.24);
  clock.advance(loop, 0.4, 5, 0);
  let count = 0;
  while (clock.due && count < 100) {
    count++;
    clock.committed(6, loop.dt);
  }
  expect(count).toBe(MAX_FRAME_STEPS);
  clock.advance(loop, 0.05, 1, 0);
  clock.advance(loop, 0, 0, 0);
  expect(clock.due).toBe(false);
});
