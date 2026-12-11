// Figure rig: part / surface ids (14 parts), 11 skeletal pivots, skeleton joints, shared colours, side helpers.
import type { Rgb, Vec3 } from '@wc3dev/procgeo';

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

/** Surface material flags stored in vertex attribute `aSkin` for crowd shaders. */
export const SKIN = {
  cloth: 0,
  skin: 1,
  glow: 2,
  metal: 3,
  leather: 4,
} as const;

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

export const FIG_COL = {
  skin: [0.38, 0.26, 0.19],
  zskin: [0.15, 0.18, 0.125],
  zskinPale: [0.2, 0.21, 0.17],
  dark: [0.022, 0.02, 0.018],
  blood: [0.16, 0.012, 0.01],
  bone: [0.42, 0.38, 0.3],
  leather: [0.11, 0.062, 0.032],
  steel: [0.24, 0.25, 0.28],
  gunmetal: [0.09, 0.095, 0.11],
  brass: [0.44, 0.31, 0.09],
  wood: [0.16, 0.088, 0.038],
  white: [1, 1, 1],
} as const satisfies Record<string, Rgb>;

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

/** Rig part ids on side sx (+1 left, -1 right). */
export const armPart = (sx: number): number => (sx > 0 ? PART.armL : PART.armR);
/** Shoulder-plate part on side sx (half follows the arm, see PAD_FOLLOW). */
export const padPart = (sx: number): number => (sx > 0 ? PART.padL : PART.padR);
export const forearmPart = (sx: number): number => (sx > 0 ? PART.forearmL : PART.forearmR);
export const legPart = (sx: number): number => (sx > 0 ? PART.legL : PART.legR);
export const shinPart = (sx: number): number => (sx > 0 ? PART.shinL : PART.shinR);
/** Rig part of held weapons (child of the right forearm). */
export const WEAPON_PART = PART.weapon;
/** Rig part of capes: hinged at CAPE_PIV, bent back and rippled by the pose's `cape` / `capeWave` / `capePh`. */
export const CAPE_PART = PART.cape;
export const CAPE_PIV = [0, 1.47, -0.1] as const satisfies Vec3;
