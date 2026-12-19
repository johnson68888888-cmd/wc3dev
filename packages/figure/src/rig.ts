// Figure rig: part ids (14 parts), 11 skeletal pivots, skeleton joints and weapon anchors of the pose tables.
import type { Vec3 } from '@wc3dev/procgeo';

/** Rig part ids stored in vertex attribute `aPart` (upper/lower limb split for GPU elbow and knee bending). */
export const PART = {
  torso: 0,
  head: 1,
  armL: 2,
  armR: 3,
  legL: 4,
  legR: 5,
  weapon: 6,
  forearmL: 7,
  forearmR: 8,
  shinL: 9,
  shinR: 10,
  cape: 11,
  /** shoulder plates: turn about the shoulder with a share (PAD_FOLLOW) of the upper arm's rotation */
  padL: 12,
  padR: 13,
} as const;

/** Share of the upper arm's rotation a shoulder plate (PART.padL / padR) follows: raised overhead it tilts up
 *  instead of flipping over with the arm. */
export const PAD_FOLLOW = 0.45;

/** Torso vertices fade from the pelvis (no lean / roll / twist) to the chest (all of it) over this band below and
 *  above the waist pivot FIG_PIV[0] (m). */
export const WAIST_BAND = [0.14, 0.03] as const;

/** Rotation pivots: 0 waist, 1 neck, 2/3 shoulder L/R, 4/5 hip L/R, 6/7 elbow L/R, 8/9 knee L/R, 10 right hand grip. */
export const FIG_PIV = [
  [0, 1.0, 0],
  [0, 1.5, 0.01],
  [0.225, 1.43, 0],
  [-0.225, 1.43, 0],
  [0.105, 0.95, 0],
  [-0.105, 0.95, 0],
  [0.24, 1.14, -0.01],
  [-0.24, 1.14, -0.01],
  [0.105, 0.51, 0.02],
  [-0.105, 0.51, 0.02],
  [-0.24, 0.8, 0.035],
] as const satisfies readonly Vec3[];

/** Joints of the standard skeleton; sx = +1 left (+x), -1 right. */
export const JOINT = {
  sh: (sx: number): Vec3 => [sx * 0.225, 1.43, 0],
  el: (sx: number): Vec3 => [sx * 0.24, 1.14, -0.01],
  wr: (sx: number): Vec3 => [sx * 0.24, 0.87, 0.02],
  hand: (sx: number): Vec3 => [sx * 0.24, 0.8, 0.035],
  hip: (sx: number): Vec3 => [sx * 0.105, 0.95, 0],
  kn: (sx: number): Vec3 => [sx * 0.105, 0.51, 0.02],
  an: (sx: number): Vec3 => [sx * 0.105, 0.1, 0],
} as const;

/** Weapon rest-space y-offsets from the right hand grip (J.hand(-1)): foregrip support spots and muzzle tips. */
export const WEAPON_ANCHOR = {
  crossbowFore: -0.24,
  rifleFore: -0.34,
  crossbowMuzzle: -0.58,
  rifleMuzzle: -0.98,
} as const;
/** Hinge of the cape part. */
export const CAPE_PIV = [0, 1.47, -0.1] as const satisfies Vec3;
