// The casts' rhythm: a charge that keeps growing before the blow, fast in it, and body, fire and damage on the same
// beats.
import { expect, test } from 'vitest';
import { BOLIDE, CAST_TIME, landing, NOVA, strikeAt, TARGETS } from './caldera.ts';
import { BEAT, CALL, chargeAt, jolt, poseAt, pressAt, throbAt } from './caldera-beat.ts';

const steps = Array.from({ length: 385 }, (_, i) => i / 100);

test('the body never runs backwards and ends the cast in step', () => {
  for (const [i, t] of steps.entries()) {
    if (!i) continue;
    const was = steps[i - 1];
    expect(poseAt('Eruption', t)).toBeGreaterThanOrEqual(poseAt('Eruption', was));
  }
  expect(poseAt('Eruption', CAST_TIME.Eruption)).toBeCloseTo(CAST_TIME.Eruption);
});

test('the charge grows without a stop up to the release, and the burst is over in a blink', () => {
  for (const [spell, from, full] of [
    ['Barrage', CALL.rise, CALL.press],
    ['Eruption', BEAT.inhale, BEAT.burst],
  ] as const) {
    for (let t = from; t < full - 0.05; t += 0.05) {
      expect(chargeAt(spell, t + 0.05)).toBeGreaterThan(chargeAt(spell, t));
      expect(poseAt(spell, t + 0.05)).toBeGreaterThan(poseAt(spell, t));
    }
    expect(chargeAt(spell, full)).toBe(1);
    expect(throbAt(spell, full)).toBeCloseTo(1);
    expect(chargeAt(spell, full + 0.1)).toBe(0);
  }
  expect(BEAT.rim - BEAT.burst).toBeLessThan(0.4);
  expect(strikeAt('Eruption', 0, NOVA.radius) * CAST_TIME.Eruption).toBeCloseTo(BEAT.rim);
});

test('the stones wait for the hand, and all land within a blink of it', () => {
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
  expect(chargeAt('Fissure', 1.3) + throbAt('Fissure', 1.3)).toBe(0);
  const shakes = steps.filter((t, i) => i && jolt('Eruption', steps[i - 1], t) > 0);
  expect(shakes).toHaveLength(2);
  expect(jolt('Barrage', 0, CAST_TIME.Barrage)).toBeCloseTo(1.25);
});
