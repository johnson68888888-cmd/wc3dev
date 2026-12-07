// Figure rig: part pivots, the standard skeleton's joints, shared colours and part ids per side.
import type { Rgb, Vec3 } from '@wc3dev/procgeo';

/** Rotation pivots per rig part: 0 torso, 1 head, 2 / 3 left / right arm, 4 / 5 left / right leg. */
export const FIG_PIV = [
  [0, 1.0, 0],
  [0, 1.5, 0.03],
  [0.21, 1.42, 0],
  [-0.21, 1.42, 0],
  [0.1, 0.95, 0],
  [-0.1, 0.95, 0],
] as const satisfies readonly Vec3[];

export const FIG_COL = {
  skin: [0.35, 0.24, 0.17],
  zskin: [0.15, 0.18, 0.125],
  zskinPale: [0.2, 0.21, 0.17],
  dark: [0.02, 0.018, 0.016],
  blood: [0.16, 0.012, 0.01],
  bone: [0.42, 0.38, 0.3],
  leather: [0.12, 0.07, 0.035],
  steel: [0.15, 0.15, 0.17],
  brass: [0.4, 0.28, 0.08],
  wood: [0.16, 0.09, 0.04],
  white: [1, 1, 1],
} as const satisfies Record<string, Rgb>;

/** Joints of the standard skeleton; sx = +1 left (+x), -1 right. */
export const JOINT = {
  sh: (sx: number): Vec3 => [sx * 0.21, 1.45, 0],
  el: (sx: number): Vec3 => [sx * 0.23, 1.16, 0.01],
  wr: (sx: number): Vec3 => [sx * 0.235, 0.86, 0.03],
  hand: (sx: number): Vec3 => [sx * 0.235, 0.79, 0.035],
  hip: (sx: number): Vec3 => [sx * 0.1, 0.98, 0],
  kn: (sx: number): Vec3 => [sx * 0.1, 0.53, 0.03],
  an: (sx: number): Vec3 => [sx * 0.1, 0.11, 0],
} as const;

/** Rig part of the arm / leg on side sx. */
export const armPart = (sx: number): number => (sx > 0 ? 2 : 3);
export const legPart = (sx: number): number => (sx > 0 ? 4 : 5);
/** Rig part of held weapons (follows the right arm). */
export const WEAPON_PART = 6;
/** Rig part of capes: hinged at CAPE_PIV, bent back and rippled by the pose's `cape` / `capeWave` / `capePh`. */
export const CAPE_PART = 7;
export const CAPE_PIV = [0, 1.47, -0.1] as const satisfies Vec3;
