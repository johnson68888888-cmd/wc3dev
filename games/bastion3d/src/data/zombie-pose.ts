// Zombie skeletal animation tables: shamble / sprint gait curves, loose reaching arms, claw swipe, idle sway.
import type { FallTable, GaitTable } from './pose.ts';

/** Per-instance zombie motion style packed in CrowdMember.b1 (`aBlend.y`) so every zombie shares one shader. */
export const ZSTYLE = { walker: 0, runner: 1, heavy: 2, bloat: 3, ram: 4 } as const;

/** Per-instance zombie status posture cue packed in CrowdMember.b2 (`aBlend.z`): burning flail or stun wobble. */
export const ZSTATUS_POSE = { none: 0, burn: 1, stun: 2 } as const;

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

/** Runner / elite feral cross-slash flurry: fast alternating double-cycle claw slashes with wide torso twists. */
export const ZOMBIE_RUNNER_ATK = {
  lean: 0.46,
  armBase: -1.45,
  armAmp: 1.05,
  armSplay: 0.32,
  elbowBase: -0.75,
  elbowAmp: 0.55,
  twistAmp: 0.52,
  rollAmp: 0.16,
  headX: -0.22,
  lunge: 0.34,
  knee: 0.42,
} as const satisfies Record<string, number>;

/** Heavy brute two-handed overhead ground slam: slow towering rear-back, thunderous synchronized crush. */
export const ZOMBIE_HEAVY_SLAM = {
  windEnd: 0.52,
  hitEnd: 0.66,
  recStart: 0.78,
  armRest: -0.65,
  armUp: -2.85,
  armHit: -0.25,
  armSplay: 0.24,
  elbowRest: -0.55,
  elbowUp: -0.45,
  elbowHit: -0.2,
  leanUp: -0.34,
  leanHit: 0.72,
  headUp: -0.35,
  headHit: 0.36,
  lunge: 0.28,
  kneeHit: 0.38,
  knee: 0.26,
} as const satisfies Record<string, number>;

/** Bloater attack: inhales & swells backward with arms flung wide, then heaves its toxic belly forward. */
export const ZOMBIE_BLOAT_HEAVE = {
  windEnd: 0.5,
  hitEnd: 0.65,
  recStart: 0.78,
  armUp: -0.75,
  armHit: -1.35,
  armSplayUp: 0.82,
  armSplayHit: 0.26,
  elbow: -0.55,
  leanUp: -0.38,
  leanHit: 0.58,
  headUp: -0.32,
  headHit: 0.3,
  lunge: 0.24,
  knee: 0.28,
} as const satisfies Record<string, number>;

/** Ram battering-log thrust: draws shoulder & log back (+wpnRecoil), then explodes forward (-wpnRecoil) into target. */
export const ZOMBIE_RAM_THRUST = {
  windEnd: 0.52,
  hitEnd: 0.66,
  recStart: 0.78,
  armRUp: 0.12,
  armRHit: -0.95,
  elbowRUp: -1.35,
  elbowRHit: -0.45,
  wpnXUp: -0.34,
  wpnXHit: -0.17,
  recoilUp: 0.36,
  recoilHit: -0.44,
  armLUp: -0.68,
  armLHit: -1.28,
  armLy: -0.45,
  elbowL: -0.82,
  twistUp: -0.45,
  twistHit: 0.42,
  leanUp: -0.12,
  leanHit: 0.48,
  lunge: 0.36,
  knee: 0.34,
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
