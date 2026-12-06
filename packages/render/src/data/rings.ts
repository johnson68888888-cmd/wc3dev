// Shock ring looks shared by every game: the hot additive inner ring and the slower dust ring of a slam.
import * as THREE from 'three/webgpu';
import type { RingLook } from '../shock-rings.ts';

export const HOT_RING = {
  color: [2.2, 1.0, 0.35],
  blending: THREE.AdditiveBlending,
  inner: 0.82,
} as const satisfies RingLook;
export const DUST_RING = {
  color: [0.09, 0.08, 0.065],
  blending: THREE.NormalBlending,
  inner: 0.45,
} as const satisfies RingLook;
