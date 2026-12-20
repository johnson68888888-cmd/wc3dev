// A telegraph, its contact frame and the affected practice targets must describe the same attack.
import { expect, test } from 'vitest';
import { BOLIDE, landing, NOVA, RIFT, strikeAt, TARGETS } from './caldera.ts';

test('fissure starts under the fist and only reaches the middle post', () => {
  expect(strikeAt('Fissure', RIFT.x, RIFT.z)).toBe(RIFT.start);
  const hits = TARGETS.map((p) => strikeAt('Fissure', p.x, p.z));
  expect(hits.map(Number.isFinite)).toEqual([false, true, false]);
  expect(hits[1]).toBeGreaterThan(RIFT.start);
  expect(hits[1]).toBeLessThan(RIFT.start + RIFT.travel);
  expect(strikeAt('Fissure', RIFT.x, RIFT.z - 0.001)).toBe(Number.POSITIVE_INFINITY);
  expect(strikeAt('Fissure', RIFT.x, RIFT.z + RIFT.length + 0.001)).toBe(Number.POSITIVE_INFINITY);
});

test('meteor markers lead the falling stones and each hit is local to its landing', () => {
  expect(BOLIDE.warning).toBeGreaterThan(BOLIDE.fall);
  for (const [i, { x, z }] of TARGETS.entries()) {
    expect(strikeAt('Barrage', x, z)).toBe(landing(i));
    expect(strikeAt('Barrage', x, z - BOLIDE.radius - 0.001)).toBe(Number.POSITIVE_INFINITY);
    if (i > 0) expect(landing(i)).toBeGreaterThan(landing(i - 1));
  }
  expect(landing(TARGETS.length - 1)).toBeLessThan(1);
});

test('the blast reaches near and far targets in order and stops at the rim', () => {
  const hits = TARGETS.map((p) => strikeAt('Eruption', p.x, p.z));
  expect(hits.every((t, i) => t > (i ? hits[i - 1] : NOVA.start) && t < NOVA.start + NOVA.travel)).toBe(true);
  expect(strikeAt('Eruption', -NOVA.radius, 0)).toBeCloseTo(NOVA.start + NOVA.travel);
  expect(strikeAt('Eruption', 0, NOVA.radius + 0.001)).toBe(Number.POSITIVE_INFINITY);
});
