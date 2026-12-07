// Hero cast pose tables: two-handed arbalest poses solved with packages/figure fk.ts, plus cast motion amounts.
import { SOL_AIM_POSE, type WeaponPose } from './pose.ts';

const AIM = SOL_AIM_POSE.crossbow;

/** 火雨: arbalest pitched ~40° up over the horde, leaning back, left hand still under the forend. */
export const HERO_FLARE_POSE = {
  ...AIM,
  lean: -0.2,
  headX: -0.35,
  legL: -0.3,
  legR: 0.36,
  kneeR: 0.3,
  armR: -0.314,
  armRy: 0.787,
  armRz: -0.636,
  elbowR: -1.718,
  armL: -1.286,
  armLy: -0.352,
  armLz: -0.05,
  elbowL: -0.566,
  wpnX: -0.02,
  wpnY: -0.447,
  wpnZ: -0.523,
} as const satisfies WeaponPose;

/** 破晓: arbalest thrust up above the head in both hands, muzzle to the sky, feet wide and straight. */
export const HERO_DAWN_POSE = {
  ...AIM,
  lean: -0.12,
  twist: -0.15,
  roll: 0,
  headX: -0.4,
  headY: 0.15,
  legL: -0.12,
  kneeL: 0.05,
  legR: 0.14,
  kneeR: 0.05,
  legSplay: 0.1,
  hipY: 0,
  armR: -1.542,
  armRy: 1.293,
  armRz: -0.482,
  elbowR: -1.411,
  armL: -2.271,
  armLy: -0.399,
  armLz: -0.033,
  elbowL: -0.02,
  wpnX: 0.812,
  wpnY: 0.633,
  wpnZ: -0.106,
} as const satisfies WeaponPose;

/** Cast motion on top of the tables: pierce lunge and sighting, release kick scale, dawn crouch, cloak billow. */
export const HERO_CAST = {
  lungeLeg: 0.18,
  lungeKnee: 0.3,
  lungeHipY: -0.05,
  sightHead: 0.08,
  kickMul: 2.2,
  crouchLeg: -0.55,
  crouchKnee: 1.1,
  crouchLean: 0.3,
  crouchHead: 0.35,
  // thighs forward and shins back drop the feet ~0.125 m at full crouch: lower the body to keep them planted
  crouchHipY: -0.125,
  thrust: 0.12,
} as const satisfies Record<string, number>;
