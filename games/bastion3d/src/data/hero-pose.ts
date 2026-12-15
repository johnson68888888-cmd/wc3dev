// Guardsman (盾卫) sword + shield pose tables solved with packages/figure fk.ts (guard-pose.ts).
import type { WeaponPose } from './pose.ts';

/** 盾卫 at rest: shield across the chest, blade held low and forward, feet planted wide. */
export const GUARD_IDLE_POSE = {
  twist: -0.1,
  lean: 0.05,
  roll: 0,
  headX: 0.05,
  headY: 0.1,
  legL: -0.12,
  kneeL: 0.15,
  legR: 0.12,
  kneeR: 0.15,
  legSplay: 0.1,
  hipY: -0.012,
  armR: 0.1,
  armRy: 0,
  armRz: -0.1,
  elbowR: -0.35,
  armL: -0.75,
  armLy: -1.0,
  armLz: 0,
  elbowL: -1.2,
  wpnX: -0.35,
  wpnY: 0,
  wpnZ: 0,
} as const satisfies WeaponPose;

/** Melee stance between blows: knees bent, shield up, blade cocked upright in front. */
export const GUARD_READY_POSE = {
  twist: -0.15,
  lean: 0.12,
  roll: 0,
  headX: 0.0,
  headY: 0.1,
  legL: -0.3,
  kneeL: 0.35,
  legR: 0.2,
  kneeR: 0.3,
  legSplay: 0.12,
  hipY: -0.04,
  armR: -0.3,
  armRy: 0,
  armRz: -0.1,
  elbowR: -0.9,
  armL: -0.85,
  armLy: -1.0,
  armLz: 0,
  elbowL: -1.2,
  wpnX: -1.3,
  wpnY: 0,
  wpnZ: 0,
} as const satisfies WeaponPose;

/** Guardsman motion: melee swing timing (s; wind-up before the blow lands, strike, recovery) and idle breathing. */
export const GUARD_MOTION = {
  windT: 0.45,
  strikeT: 0.12,
  recoverT: 0.4,
  breathHz: 1.4,
  breathArm: 0.025,
  breathHipY: 0.006,
} as const satisfies Record<string, number>;
