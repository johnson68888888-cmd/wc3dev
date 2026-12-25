// Vitest: a pointer's ray meets the box it rests on, and never one behind the camera.
import { expect, it } from 'vitest';
import { boxHit } from './ray-box.ts';

const ray = { x: 0, y: 10, z: 0, dx: 0, dy: -Math.SQRT1_2, dz: -Math.SQRT1_2 };
const box = (z: number) => ({ x: 0, y: 0, z, hx: 2, hz: 2, h: 4 });

it('measures the distance to the face it meets first', () => {
  expect(boxHit(ray, box(-10))).toBeCloseTo(6 * Math.SQRT2 + 2 * Math.SQRT2);
  expect(boxHit(ray, box(-8))).toBeCloseTo(6 * Math.SQRT2);
});
it('misses what stands beside the ray, beyond its end on the ground or behind the camera', () => {
  expect(boxHit(ray, { ...box(-10), x: 5 })).toBe(Number.POSITIVE_INFINITY);
  expect(boxHit(ray, box(-30))).toBe(Number.POSITIVE_INFINITY);
  expect(boxHit(ray, box(3))).toBe(Number.POSITIVE_INFINITY);
});
it('a building half beside the camera does not fill the screen', () => {
  const low = { ...ray, y: 3 };
  expect(boxHit(low, { ...box(1), x: 3 })).toBe(Number.POSITIVE_INFINITY);
});
it('is 0 from inside', () => expect(boxHit({ ...ray, y: 2 }, box(0))).toBe(0));
