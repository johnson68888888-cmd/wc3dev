// The gaoler's chains: links keep their length, and a parted chain recoils and falls.
import { Vector3 } from 'three/webgpu';
import { expect, test } from 'vitest';
import { Rope } from './rope.ts';

const A = new Vector3(0, 2, 0);
const B = new Vector3(2, 4, 0);
const run = (rope: Rope, seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / 60) rope.step(1 / 60, A, B);
};

test('a slack chain sags between its ends', () => {
  const rope = new Rope(A, B, 12, 1.2);
  run(rope, 2);
  expect(rope.at[0].distanceTo(A)).toBeLessThan(0.05);
  expect(rope.at[6].y).toBeLessThan(2.95);
});

test('a parted chain leaves two hanging ends, and drops to the ground once it slips off the wrist', () => {
  const rope = new Rope(A, B, 12, 1.05);
  run(rope, 0.5);
  rope.snap(0.5, 9);
  run(rope, 4);
  expect(rope.at[rope.cut].distanceTo(rope.at[rope.cut + 1])).toBeGreaterThan(0.8);
  expect(Math.abs(rope.at[rope.cut + 1].x - B.x)).toBeLessThan(0.3);
  rope.loose = true;
  run(rope, 3);
  for (let i = 0; i <= rope.cut; i++) expect(rope.at[i].y).toBeCloseTo(0.07);
});
