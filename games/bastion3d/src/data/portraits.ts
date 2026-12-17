// Selection portrait framing in native rig units, relative to the idle head joint.
import type { GlbHeroKey } from './hero-glb.ts';

export const STUDIO = {
  pixels: 288,
  background: 0x16151a,
  sky: 0xfff1df,
  ground: 0x948399,
  fill: 1.3,
  key: 0xffe4c4,
  keyPos: [-2, 3, 4],
  rimPos: [2, 2, -2],
  edge: 3.6,
  fov: 25,
  near: 0.02,
  far: 10,
  speed: 0.85,
} as const;

// Field height, down from head, camera yaw and elevation in radians, key light strength and rim tint.
type Frame = readonly [span: number, drop: number, yaw: number, pitch: number, key: number, rim: number];
export const PORTRAITS = {
  hero: [0.7, 0.006, -0.24, 0.035, 3.3, 0xffb967],
  iron: [0.93, -0.004, 0.24, 0.025, 3.2, 0x8ecaff],
  blademaster: [0.64, 0.002, -0.41, 0.022, 3.1, 0x65d5ff],
  lichking: [1.025, -0.016, 0.32, 0.015, 3.5, 0x50caff],
  ghoul: [0.625, 0.018, -0.21, -0.1, 3.7, 0x85eebe],
} as const satisfies Record<GlbHeroKey, Frame>;

export type PortraitKey = keyof typeof PORTRAITS;
