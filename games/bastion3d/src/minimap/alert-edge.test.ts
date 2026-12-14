// Edge arrow geometry (edgeArrow): on-screen null, four edges, corner, behind the camera.
import { expect, test, vi } from 'vitest';
import { edgeArrow } from './alert-edge.ts';

vi.mock('../render/camera.ts', () => ({ toScreen: () => [0, 0, 0] }));

const W = 1000;
const H = 600;
const M = 20;

test('an on-screen point has no arrow', () => {
  expect(edgeArrow(500, 300, W, H, M)).toBeNull();
  expect(edgeArrow(M, M, W, H, M)).toBeNull();
});

test('left / right / top / bottom clamp to the inset edge and point outwards', () => {
  const l = edgeArrow(-400, 300, W, H, M);
  expect(l?.x).toBeCloseTo(M);
  expect(l?.y).toBeCloseTo(300);
  expect(l?.rot).toBeCloseTo(Math.PI);
  const r = edgeArrow(2000, 300, W, H, M);
  expect(r?.x).toBeCloseTo(W - M);
  expect(r?.rot).toBeCloseTo(0);
  const t = edgeArrow(500, -900, W, H, M);
  expect(t?.y).toBeCloseTo(M);
  expect(t?.rot).toBeCloseTo(-Math.PI / 2);
  const b = edgeArrow(500, 1500, W, H, M);
  expect(b?.y).toBeCloseTo(H - M);
  expect(b?.rot).toBeCloseTo(Math.PI / 2);
});

test('a diagonal point lands on the corner', () => {
  const c = edgeArrow(W / 2 + 100 * (W / 2 - M), H / 2 + 100 * (H / 2 - M), W, H, M);
  expect(c?.x).toBeCloseTo(W - M);
  expect(c?.y).toBeCloseTo(H - M);
  const d = edgeArrow(-100000, -100000, W, H, M);
  expect(d?.x).toBeGreaterThanOrEqual(M);
  expect(d?.y).toBeGreaterThanOrEqual(M);
});

test('a point behind the camera is mirrored through the centre, even when it projects on screen', () => {
  const a = edgeArrow(700, 300, W, H, M, true);
  expect(a?.x).toBeCloseTo(M);
  expect(a?.rot).toBeCloseTo(Math.PI);
  const up = edgeArrow(500, 100, W, H, M, true);
  expect(up?.y).toBeCloseTo(H - M);
});
