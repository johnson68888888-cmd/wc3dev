// View numbers: camera, lights, colours, effect sizes. Tune the look here, one value per line.
import type { RingLook } from '@wc3dev/render';
import * as THREE from 'three/webgpu';

export const VIEW = {
  background: 0x10161c,
  camera: { fov: 45, near: 0.1, far: 200, x: 0, y: 26, z: 22 },
  hemi: { sky: 0xbfd8ff, ground: 0x203018, intensity: 1.2 },
  sun: { color: 0xffffff, intensity: 2, x: 6, y: 12, z: 4 },
  ground: { dark: 0x23392c, light: 0x2d4a38, roughness: 0.9 },
  player: { radius: 0.5, color: 0x4fc3f7 },
  coin: {
    radius: 0.4,
    depth: 0.08,
    height: 0.6,
    color: 0xffc640,
    glow: 0x7a4a00,
    /** glow brightness swings base ± swing, pulse rad/s */
    pulse: 5,
    glowBase: 0.8,
    glowSwing: 0.4,
    spinMs: 400,
    metalness: 0.8,
    roughness: 0.3,
  },
  /** Pickup flash: one of `pool` rings (render ShockRings) `lift` m above the ground grows to `size` m in `life` s. */
  ring: { pool: 8, life: 0.5, size: 2, lift: 0.05 },
} as const;
/** The pickup ring's look: warm additive band, the outer quarter of the disc. */
export const RING_LOOK = {
  color: [1.6, 1.3, 0.6],
  blending: THREE.AdditiveBlending,
  inner: 0.75,
} as const satisfies RingLook;
/** Without a first frame by then, the error overlay asks to reload, ms. */
export const LOAD_TIMEOUT_MS = 20_000;
