// frost knight (霜誓骑士) pose key tables: imperious dreadlord stance, commanding the runeblade cleave, Frost Nova palm
// blast, Raise Dead downward necromancy and the iconic the runeblade-skyward Frost Wyrm summoning ritual.
import type { CapeLook, WeaponPose } from './pose.ts';

/** Imperious dreadlord idle: the runeblade poised diagonally at right side, broad shoulders squared. */
export const LICH_IDLE_POSE = {
  twist: -0.14,
  lean: 0.05,
  roll: 0,
  headX: 0.04,
  headY: 0.1,
  legL: -0.1,
  kneeL: 0.14,
  legR: 0.1,
  kneeR: 0.12,
  legSplay: 0.11,
  hipY: -0.01,
  armR: -0.42,
  armRy: 0.18,
  armRz: -0.24,
  elbowR: -0.52,
  armL: -0.18,
  armLy: -0.18,
  armLz: 0.24,
  elbowL: -0.42,
  wpnX: -0.58,
  wpnY: 0.14,
  wpnZ: -0.18,
} as const satisfies WeaponPose;

/** Heavy armored dreadlord march: torso upright with menace, the runeblade angled forward-down. */
export const LICH_RUN_UPPER = {
  lean: 0.18,
  headX: -0.1,
  armR: 0.42,
  armRy: -0.16,
  armRz: -0.28,
  elbowR: -0.24,
  armL: -0.35,
  armLy: -0.16,
  armLz: 0.26,
  elbowL: -0.78,
  wpnX: 0.28,
  wpnY: 0.08,
  wpnZ: -0.16,
} as const;

/** Combat guard stance between swings: the runeblade held ready across the front. */
export const LICH_READY_POSE = {
  twist: -0.24,
  lean: 0.12,
  roll: 0,
  headX: 0.03,
  headY: 0.18,
  legL: -0.26,
  kneeL: 0.32,
  legR: 0.2,
  kneeR: 0.24,
  legSplay: 0.13,
  hipY: -0.04,
  armR: -0.64,
  armRy: 0.26,
  armRz: -0.24,
  elbowR: -0.78,
  armL: -0.48,
  armLy: -0.4,
  armLz: 0.2,
  elbowL: -0.82,
  wpnX: -0.88,
  wpnY: 0.18,
  wpnZ: -0.22,
} as const satisfies WeaponPose;

/** Overhead the runeblade wind-up: coiled right, runeblade lifted high behind right pauldron. */
export const LICH_WIND_POSE = {
  twist: -0.56,
  lean: -0.08,
  roll: -0.08,
  headX: 0.02,
  headY: 0.42,
  legL: -0.32,
  kneeL: 0.38,
  legR: 0.24,
  kneeR: 0.28,
  legSplay: 0.14,
  hipY: -0.04,
  armR: -2.46,
  armRy: -0.3,
  armRz: -0.48,
  elbowR: -0.65,
  armL: -0.72,
  armLy: -0.32,
  armLz: 0.28,
  elbowL: -0.82,
  wpnX: -0.16,
  wpnY: -0.2,
  wpnZ: -0.3,
} as const satisfies WeaponPose;

/** Crushing the runeblade cleave follow-through: heavy diagonal sweep across front arc. */
export const LICH_SLASH_POSE = {
  twist: 0.62,
  lean: 0.3,
  roll: 0.1,
  headX: 0.08,
  headY: -0.44,
  legL: -0.44,
  kneeL: 0.5,
  legR: 0.3,
  kneeR: 0.24,
  legSplay: 0.15,
  hipY: -0.075,
  armR: -1.18,
  armRy: 0.9,
  armRz: -0.2,
  elbowR: -0.16,
  armL: 0.26,
  armLy: -0.22,
  armLz: 0.48,
  elbowL: -0.68,
  wpnX: -1.2,
  wpnY: 0.34,
  wpnZ: 0.68,
} as const satisfies WeaponPose;

/** 霜冻新星: left frost-gauntlet thrust sharply forward while the runeblade pulls back in counterbalance. */
export const LICH_NOVA_POSE = {
  twist: -0.34,
  lean: 0.18,
  roll: 0,
  headX: -0.04,
  headY: 0.28,
  legL: -0.32,
  kneeL: 0.34,
  legR: 0.26,
  kneeR: 0.22,
  legSplay: 0.13,
  hipY: -0.04,
  armR: 0.32,
  armRy: -0.28,
  armRz: -0.38,
  elbowR: -0.42,
  armL: -1.56,
  armLy: 0.12,
  armLz: 0.16,
  elbowL: -0.14,
  wpnX: 0.32,
  wpnY: -0.14,
  wpnZ: -0.18,
} as const satisfies WeaponPose;

/** 召唤食尸鬼: the runeblade plunged toward the frozen ground while left claw beckons the dead upward. */
export const LICH_RAISE_POSE = {
  twist: 0.12,
  lean: 0.24,
  roll: 0,
  headX: 0.14,
  headY: -0.06,
  legL: -0.22,
  kneeL: 0.3,
  legR: 0.22,
  kneeR: 0.28,
  legSplay: 0.14,
  hipY: -0.06,
  armR: -0.68,
  armRy: 0.16,
  armRz: -0.14,
  elbowR: -0.16,
  armL: -1.96,
  armLy: 0.2,
  armLz: 0.42,
  elbowL: -0.32,
  wpnX: -0.1,
  wpnY: 0,
  wpnZ: 0,
} as const satisfies WeaponPose;

/** 召唤冰霜巨龙: iconic cinematic ritual — the runeblade thrust straight into the frozen sky. */
export const LICH_WYRM_POSE = {
  twist: -0.12,
  lean: -0.14,
  roll: 0,
  headX: -0.32,
  headY: 0.08,
  legL: -0.16,
  kneeL: 0.16,
  legR: 0.2,
  kneeR: 0.18,
  legSplay: 0.16,
  hipY: 0.02,
  armR: -3.02,
  armRy: 0.06,
  armRz: -0.14,
  elbowR: -0.08,
  armL: -0.46,
  armLy: 0.18,
  armLz: 0.62,
  elbowL: -0.34,
  wpnX: -0.06,
  wpnY: 0,
  wpnZ: -0.04,
} as const satisfies WeaponPose;

/** Subtle living idle motion for the frost knight. */
export const LICH_MOTION = {
  breathHz: 1.5,
  breathArm: 0.028,
  breathHipY: 0.008,
  scanHz: 0.36,
  scanHead: 0.14,
  /** idle weight shift: slow shoulder turn (rad) at swayHz */
  swayHz: 0.23,
  swayTwist: 0.05,
  /** march: shoulders counter-turn against the stride (rad) */
  strideTwist: 0.07,
} as const;

/** Swing timing feel: back-ease overshoot (0: none), coil back and twist on the wind-up, drive forward and unwind
 *  through the strike (rad); headKeep: share of the lean the neck takes back so the eyes stay level. */
export const LICH_SWING_FEEL = {
  overshoot: 1.4,
  coilLean: -0.07,
  coilTwist: -0.24,
  driveLean: 0.15,
  driveTwist: 0.32,
  headKeep: 0.6,
} as const;

export const LICH_CAPE = {
  vary: 18,
  rest: [1.2, 0.05, 0.11],
  walk: [0.11, 0.42],
  hit: 0.35,
  dead: [2, 0.55],
  wave: [0.06, 0.17, 0.18],
  phase: 2.2,
} as const satisfies CapeLook;
