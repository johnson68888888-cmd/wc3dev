// oneBlend: the pools and rings of both looks keep one GPU blend state, so they share their pipeline.
import * as THREE from 'three/webgpu';
import { expect, it } from 'vitest';
import { makePoints } from './particles.ts';
import { ShockRings } from './shock-rings.ts';

const MODES = [THREE.AdditiveBlending, THREE.NormalBlending];
const state = (m: THREE.Material): unknown[] => [m.blending, m.premultipliedAlpha, m.side, m.depthWrite];

it('glowing and covering particles share a blend state', () => {
  const [glow, cover] = MODES.map((b) => state(makePoints(1, new THREE.Color(), b).sprite.material));
  expect(glow).toEqual(cover);
  expect(glow.slice(0, 2)).toEqual([THREE.NormalBlending, true]);
});

it('hot and dust rings share a blend state', () => {
  const look = { color: [1, 1, 1], inner: 0.5 } as const;
  const [hot, dust] = MODES.map((blending) =>
    state(new ShockRings(1, { ...look, blending }).mesh.material as THREE.Material),
  );
  expect(hot).toEqual(dust);
});
