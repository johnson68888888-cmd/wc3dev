// Particle pool of the boss's glowing breath (render pointPools def), shared by every game showing the boss.
import type { PoolDef } from '@wc3dev/render';
import * as THREE from 'three/webgpu';

export const BREATH_POOL = {
  n: 900,
  color: [0.35, 1.3, 0.25],
  blending: THREE.AdditiveBlending,
  motion: { grav: -0.4, drag: 2.2, grow: 5, fadeIn: 0.1, peak: 0.35 },
} as const satisfies PoolDef;
