// Fire particle pools (render pointPools defs without a size): hot sparks and rising embers, shared by every game.
import * as THREE from 'three/webgpu';
import type { PoolDef } from '../particles.ts';

type FirePool = Omit<PoolDef, 'n'>;

export const SPARKS = {
  color: [5.0, 1.6, 0.3],
  blending: THREE.AdditiveBlending,
  motion: { grav: 14, drag: 0.6, floor: 0.03, fadeIn: 0.02 },
} as const satisfies FirePool;
export const EMBERS = {
  color: [3.2, 1.0, 0.18],
  blending: THREE.AdditiveBlending,
  motion: { grav: -0.15, drag: 0.4, fadeIn: 0.05, swirl: 0.8 },
} as const satisfies FirePool;
