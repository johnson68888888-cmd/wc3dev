// A click means the body it rests on: every kind has its own measure, and a long body is hit along all of its length.
import { expect, test } from 'vitest';
import { type BodyShape, HOST_SHAPE, helperShape, rankShape, unitShape } from '../data/body-shape.ts';
import { WILDLIFE } from '../data/frontier.ts';
import { GUARD_IDS, GUARD_RANK, GUARD_STATS } from '../data/hall-posts.ts';
import { HELPERS, type Helper } from '../data/horde-industry.ts';
import { HOST } from '../data/legion.ts';
import { CROWN_STAG, LORD_RANK } from '../data/lords.ts';
import { UDEF } from '../data/units.ts';
import { bodyRatio, type StandingBody } from './ray-body.ts';
import type { Ray } from './ray-box.ts';

const STAG = rankShape(LORD_RANK.stag) as BodyShape;
const stand = (yaw: number): StandingBody => ({ x: 10, y: 0, z: 20, yaw, k: 1, shape: STAG });
/** Straight down on the point `f` metres ahead of him and `r` to his side. */
function above(yaw: number, f: number, r: number): Ray {
  const [si, co] = [Math.sin(yaw), Math.cos(yaw)];
  return { x: 10 + si * f + co * r, y: 50, z: 20 + co * f - si * r, dx: 0, dy: -1, dz: 0 };
}

test.each([0, 0.7, 2.5, -1.6])('a stag facing %f is hit from head to tail', (yaw) => {
  expect(bodyRatio(above(yaw, STAG[1] * 0.95, 0), stand(yaw), 0)).toBeLessThan(1);
  expect(bodyRatio(above(yaw, -STAG[0] * 0.95, 0), stand(yaw), 0)).toBeLessThan(1);
  expect(bodyRatio(above(yaw, STAG[1] * 1.1, 0), stand(yaw), 0)).toBeGreaterThan(1);
  expect(bodyRatio(above(yaw, 0, STAG[2] * 1.05), stand(yaw), 0)).toBeGreaterThan(1);
});
test('the nearer the middle, the squarer the hit', () => {
  const at = (r: number) => bodyRatio(above(0, 0, r), stand(0), 0);
  expect(at(0.5)).toBeLessThan(at(1));
  expect(bodyRatio(above(0, (STAG[1] - STAG[0]) / 2, 0), stand(0), 0)).toBeCloseTo(0);
});
test('a level ray over his back misses, and a body behind the camera is never hit', () => {
  const level: Ray = { x: 10, y: STAG[4] + 0.3, z: 0, dx: 0, dy: 0, dz: 1 };
  expect(bodyRatio(level, stand(0), 0)).toBeGreaterThan(1);
  expect(bodyRatio({ ...level, y: 3 }, stand(0), 0)).toBeLessThan(1);
  expect(bodyRatio({ ...level, y: 3, z: 60 }, stand(0), 0)).toBeGreaterThan(1);
});
test('far away a small body keeps its least size', () => {
  const man: StandingBody = { ...stand(0), shape: unitShape('ranger') };
  expect(bodyRatio(above(0, 0, 1.4), man, 0)).toBeGreaterThan(1);
  expect(bodyRatio(above(0, 0, 1.4), man, 1.5)).toBeLessThan(1);
});

const sound = (name: string, shape: BodyShape | undefined, tall: number): void => {
  expect(shape, name).toBeDefined();
  const [tail, head, side, low, top] = shape as BodyShape;
  expect(Math.min(tail, head, side, top - low), name).toBeGreaterThan(0);
  expect(top / tall, name).toBeGreaterThan(0.4);
  expect(top / tall, name).toBeLessThan(1.75);
};
test('everybody who can be clicked has a measure that fits the size the game gives it', () => {
  for (const id of GUARD_IDS) sound(id, rankShape(GUARD_RANK[id]), GUARD_STATS[id].sc);
  for (const [k, w] of Object.entries(WILDLIFE)) sound(k, rankShape(w.rank), w.height);
  sound('stag', STAG, CROWN_STAG.sc);
  for (const [k, h] of HOST.entries()) sound(h.id, HOST_SHAPE[k + 1], h.height);
  for (const job of Object.keys(HELPERS) as Helper[]) sound(job, helperShape(job), 2);
  for (const d of Object.values(UDEF)) sound(d.key, unitShape(d.key), d.guest || d.sc > 1.6 ? d.sc : d.sc * 1.8);
});
