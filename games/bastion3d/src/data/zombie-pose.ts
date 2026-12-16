// Zombie skeletal animation tables: shamble / sprint gait curves, loose reaching arms, death fall and status cues.
import type { FallTable, GaitTable } from './pose.ts';
import { ZRANK } from './zombies.ts';

/** The material uses the envelope directly, both skinning paths square it for displacement. */
export function impactWeight(rank: number, age: number, attacking: boolean): number {
  if (age >= 1) return 0;
  const flash = 1 - Math.max(0, age);
  if (!rank || rank === ZRANK.bloat) return flash;
  const cap = rank === ZRANK.elite ? 0.46 : 0.36;
  return cap * (attacking ? 0.68 : 1) * flash * (2 - flash);
}

/** Per-instance zombie motion style packed in CrowdMember.b1 (`aBlend.y`) so every zombie shares one shader. */
export const ZSTYLE = { walker: 0, runner: 1, heavy: 2, bloat: 3, ram: 4 } as const;

/** Signed strength in aBlend.z for both LODs. Positive flails, negative droops. */
export function statusPose(rank: number, burning: boolean, stunned: boolean): number {
  if (!burning && !stunned) return 0;
  const weight = !rank || rank === ZRANK.bloat ? 1 : 0.24;
  return burning ? weight : -weight;
}

/** Walker / fatty shamble: short stride, soft knees; the bob keeps the stance foot planted (pose.test.ts). */
export const ZOMBIE_WALK = {
  legAmp: -0.36,
  legHarm2: 0.03,
  legBias: -0.02,
  kneeBase: 0.34,
  kneeAmp1: 0.38,
  kneePhase1: 0.32,
  kneeAmp2: 0.12,
  kneePhase2: 0.5,
  kneeMin: 0.1,
  hipBobBase: -0.032,
  hipBobAmp: 0.033,
} as const satisfies GaitTable;

/** Runner sprint: long stride and deep swing knee; the bob leaves a short flight phase, never sinks a foot. */
export const RUNNER_RUN = {
  legAmp: -0.78,
  legHarm2: 0.05,
  legBias: -0.08,
  kneeBase: 0.75,
  kneeAmp1: 0.7,
  kneePhase1: 0.4,
  kneeAmp2: 0.15,
  kneePhase2: 0.5,
  kneeMin: 0.12,
  hipBobBase: -0.104,
  hipBobAmp: 0.124,
} as const satisfies GaitTable;

/** Shamble upper body: reaching arms that sway loosely, floppy elbows, lolling head, limp for vr above `limpVr`. */
export const ZOMBIE_SHAMBLE = {
  armL: -1.25,
  armR: -1.05,
  armSway: 0.18,
  armStep: 0.08,
  armSplay: 0.1,
  elbow: -0.38,
  elbowSway: 0.22,
  lean: 0.26,
  leanBob: 0.05,
  roll: 0.1,
  twist: 0.12,
  hipSway: 0.03,
  headX: 0.22,
  headNod: 0.12,
  headLoll: 0.22,
  limpVr: 0.6,
  limpKnee: 0.45,
  limpRoll: 0.08,
} as const satisfies Record<string, number>;

/** Runner upper body: hunched forward, arms pumping with bent elbows, head thrust forward. */
export const RUNNER_UPPER = {
  arm: -1.2,
  armPump: 0.7,
  elbow: -0.95,
  elbowPump: 0.25,
  lean: 0.52,
  roll: 0.06,
  twist: 0.18,
  headX: -0.32,
} as const satisfies Record<string, number>;

/** Hit flinch added on top of any live pose, scaled by the hit flash (aBlend.x, 1 → 0 over ZOMBIE_VIEW.flashT). */
export const ZOMBIE_FLINCH = {
  lean: -0.22,
  headX: -0.35,
  arm: 0.3,
  elbow: -0.25,
  twist: 0.12,
  knee: 0.1,
} as const satisfies Record<string, number>;

/** Heavy brute lumber (fatty / butcher / champion): deep wide roll, heavy low swinging club/fists, hunched neck. */
export const ZOMBIE_HEAVY_WALK = {
  armL: -0.58,
  armR: -0.58,
  armSwing: 0.42,
  armSplay: 0.24,
  elbow: -0.62,
  lean: 0.22,
  roll: 0.2,
  twist: 0.22,
  hipSway: 0.085,
  headX: 0.16,
} as const satisfies Record<string, number>;

/** Bloater waddle: leans slightly back to balance the giant toxic belly, arms spread wide outward. */
export const ZOMBIE_BLOAT_WALK = {
  armL: -0.42,
  armR: -0.42,
  armSway: 0.18,
  armSplay: 0.48,
  elbow: -0.55,
  lean: -0.14,
  roll: 0.22,
  twist: 0.14,
  hipSway: 0.09,
  headX: -0.12,
} as const satisfies Record<string, number>;

/** Ram siege march: deep forward brace carrying the iron-capped log horizontally forward along +z. */
export const ZOMBIE_RAM_WALK = {
  armR: -0.48,
  elbowR: -0.92,
  armL: -1.05,
  armLy: -0.45,
  elbowL: -0.82,
  wpnX: -0.17,
  lean: 0.28,
  roll: 0.09,
  twist: -0.2,
  hipSway: 0.04,
  headX: -0.14,
} as const satisfies Record<string, number>;

/** Status posture overlays: burning panic arm-flail and stunned dazed droop. */
export const ZOMBIE_STATUS_FX = {
  burnHz: 14,
  burnArm: 0.65,
  burnSplay: 0.35,
  burnHead: 0.35,
  stunHz: 4.5,
  stunLean: 0.32,
  stunHead: 0.42,
  stunRoll: 0.16,
} as const satisfies Record<string, number>;

/** Death: the knees buckle first, then the body tips over, backward or (about half the zombies) face down. */
export const ZOMBIE_FALL = {
  buckleT: 0.3,
  tipStart: 0.15,
  tipEnd: 0.7,
  tip: 1.5,
  knee: 0.85,
  hipY: -0.14,
  lean: 0.35,
  armBack: -2.3,
  armFwd: -2.8,
  elbow: -0.5,
  headBack: -0.4,
  headFwd: 0.35,
} as const satisfies FallTable;
