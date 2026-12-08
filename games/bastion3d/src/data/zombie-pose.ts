// Zombie skeletal animation tables: shamble / sprint gait curves, loose reaching arms, claw swipe, idle sway.
import type { GaitTable } from './pose.ts';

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

/** Claw swipe over one attack cycle: wind-up (folded elbows), strike (elbows snap straight, lunge), recovery. */
export const ZOMBIE_SWIPE = {
  windEnd: 0.45,
  hitEnd: 0.6,
  recStart: 0.7,
  armRest: -1.1,
  armUp: -2.5,
  armHit: -0.5,
  elbowRest: -0.5,
  elbowUp: -1.4,
  elbowHit: -0.15,
  rightLag: 0.06,
  lean: 0.18,
  leanUp: -0.25,
  leanHit: 0.6,
  twistUp: 0.15,
  twistHit: -0.3,
  headHit: 0.25,
  lunge: 0.15,
  kneeHit: 0.15,
  knee: 0.25,
} as const satisfies Record<string, number>;

/** Dormant idle: hunched sway, weight shifting between soft knees, arms dangling, head lolling. */
export const ZOMBIE_IDLE = {
  lean: 0.4,
  leanSway: 0.05,
  headX: 0.55,
  headNod: 0.12,
  headLoll: 0.25,
  arm: -0.12,
  armSway: 0.1,
  elbow: -0.35,
  elbowSway: 0.12,
  knee: 0.14,
  shiftKnee: 0.08,
  shiftHip: 0.025,
  roll: 0.07,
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
} as const satisfies Record<string, number>;
