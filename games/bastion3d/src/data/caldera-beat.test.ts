// The great cast's rhythm: still before the burst, fast in it, and body, fire and damage on the same beats.
import { expect, test } from 'vitest';
import { BOLIDE, CAST_TIME, landing, NOVA, strikeAt, TARGETS } from './caldera.ts';
import { BEAT, CALL, hushAt, jolt, poseAt, pressAt, stillness } from './caldera-beat.ts';

const steps = Array.from({ length: 385 }, (_, i) => i / 100);

test('body and flames never run backwards and end the cast in step', () => {
  for (const [i, t] of steps.entries()) {
    if (!i) continue;
    const was = steps[i - 1];
    expect(poseAt('Eruption', t)).toBeGreaterThanOrEqual(poseAt('Eruption', was));
    expect(t - stillness('Eruption', t)).toBeGreaterThanOrEqual(was - stillness('Eruption', was) - 1e-9);
  }
  expect(poseAt('Eruption', CAST_TIME.Eruption)).toBeCloseTo(CAST_TIME.Eruption);
  expect(stillness('Eruption', BEAT.rim)).toBe(0);
});

test('everything stands still before the burst, which then crosses the arena in well under half a second', () => {
  const [a, b] = [BEAT.hush + 0.02, BEAT.burst - 0.04];
  expect(b - stillness('Eruption', b)).toBeCloseTo(a - stillness('Eruption', a));
  expect(poseAt('Eruption', b) - poseAt('Eruption', a)).toBeLessThan(0.06);
  expect(hushAt('Eruption', b)).toBe(1);
  expect(BEAT.rim - BEAT.burst).toBeLessThan(0.4);
  expect(strikeAt('Eruption', 0, NOVA.radius) * CAST_TIME.Eruption).toBeCloseTo(BEAT.rim);
});

test('the stones hang still until the hand comes down, and all land within a blink of it', () => {
  const at = CALL.press - 0.02;
  expect(at - stillness('Barrage', at)).toBeCloseTo(CALL.hush);
  expect(pressAt('Barrage', CALL.press)).toBe(0);
  expect(pressAt('Barrage', CALL.pressed)).toBe(1);
  expect(pressAt('Barrage', CAST_TIME.Barrage)).toBe(0);
  const [first, last] = [landing(0) * CAST_TIME.Barrage, landing(2) * CAST_TIME.Barrage];
  expect(first - BOLIDE.fall * CAST_TIME.Barrage).toBeGreaterThan(CALL.press);
  expect(last).toBeLessThan(CALL.press + 0.35);
  for (let i = 1; i < 3; i++) {
    const [a, b] = [TARGETS[i - 1], TARGETS[i]];
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(2 * BOLIDE.radius);
  }
});

test('the other casts keep their own time, and each blow shakes the camera once', () => {
  expect(hushAt('Fissure', 1.3) + stillness('Fissure', 1.3)).toBe(0);
  const shakes = steps.filter((t, i) => i && jolt('Eruption', steps[i - 1], t) > 0);
  expect(shakes).toHaveLength(2);
  expect(jolt('Barrage', 0, CAST_TIME.Barrage)).toBeCloseTo(1.25);
});
