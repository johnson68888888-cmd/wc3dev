// Skeletal animation tables for soldiers: gait curves, idle breathing, two-handed weapon poses, recoil, blend rates.

/** Soldier weapon style id passed in CrowdMember.b3 (`aBlend.w`) so all soldiers share one shader program. */
export const SOL_STYLE = { crossbow: 0, rifle: 1, hero: 2, firebearer: 3, guardsman: 4 } as const;

/** View-side pose transition rates (1/s) and shot recoil envelope (s). */
export const POSE_BLEND = {
  walkIn: 11,
  walkOut: 9,
  atkIn: 15,
  atkOut: 7,
  recoilRise: 0.035,
  recoilCrossbow: 9.5,
  recoilRifle: 5.5,
} as const satisfies Record<string, number>;

/** Two-handed static pose snapshot (rad, hipY in m); solved via packages/figure fk.ts so left hand cradles forend. */
export interface WeaponPose {
  readonly twist: number;
  readonly lean: number;
  readonly roll: number;
  readonly headX: number;
  readonly headY: number;
  readonly legL: number;
  readonly kneeL: number;
  readonly legR: number;
  readonly kneeR: number;
  readonly legSplay: number;
  readonly hipY: number;
  readonly armR: number;
  readonly armRy: number;
  readonly armRz: number;
  readonly elbowR: number;
  readonly armL: number;
  readonly armLy: number;
  readonly armLz: number;
  readonly elbowL: number;
  readonly wpnX: number;
  readonly wpnY: number;
  readonly wpnZ: number;
}

/** Relaxed two-handed low-ready guard poses (weapon angled down-left across the front, both hands holding it). */
export const SOL_IDLE_POSE = {
  crossbow: {
    twist: -0.14,
    lean: 0.03,
    roll: 0,
    headX: 0.02,
    headY: 0.14,
    legL: -0.06,
    kneeL: 0.08,
    legR: 0.1,
    kneeR: 0.08,
    legSplay: 0.06,
    hipY: -0.008,
    armR: 0.409,
    armRy: 0.743,
    armRz: -0.331,
    elbowR: -1.647,
    armL: -0.305,
    armLy: -0.594,
    armLz: 0.05,
    elbowL: -0.733,
    wpnX: -0.001,
    wpnY: -0.464,
    wpnZ: 0.105,
  },
  rifle: {
    twist: -0.18,
    lean: 0.03,
    roll: 0,
    headX: 0.02,
    headY: 0.18,
    legL: -0.06,
    kneeL: 0.08,
    legR: 0.1,
    kneeR: 0.08,
    legSplay: 0.06,
    hipY: -0.008,
    armR: 0.424,
    armRy: 0.644,
    armRz: -0.306,
    elbowR: -1.724,
    armL: -0.334,
    armLy: -0.388,
    armLz: 0.05,
    elbowL: -0.637,
    wpnX: 0.108,
    wpnY: -0.411,
    wpnZ: 0.265,
  },
} as const satisfies Record<'crossbow' | 'rifle', WeaponPose>;

/** Idle breathing, slow weight shift and vigilant head-scan motion layered onto SOL_IDLE_POSE. */
export const SOL_IDLE_MOTION = {
  breathHz: 1.55,
  breathLean: 0.022,
  breathHipY: 0.008,
  breathArm: 0.025,
  shiftHz: 0.55,
  shiftRoll: 0.032,
  shiftTwist: 0.04,
  shiftKnee: 0.045,
  scanHz: 0.42,
  scanHeadY: 0.22,
  scanHeadX: 0.04,
} as const satisfies Record<string, number>;

/** Two-handed bladed aiming poses: muzzle straight along +z, buttstock in right shoulder, left hand under forend. */
export const SOL_AIM_POSE = {
  crossbow: {
    twist: -0.32,
    lean: 0.09,
    roll: 0.03,
    headX: 0.07,
    headY: 0.32,
    legL: -0.26,
    kneeL: 0.24,
    legR: 0.28,
    kneeR: 0.2,
    legSplay: 0.06,
    hipY: -0.035,
    armR: -0.222,
    armRy: 0.874,
    armRz: -0.75,
    elbowR: -1.93,
    armL: -0.929,
    armLy: -0.34,
    armLz: -0.077,
    elbowL: -0.968,
    wpnX: 0.612,
    wpnY: -0.323,
    wpnZ: -0.681,
  },
  rifle: {
    twist: -0.38,
    lean: 0.11,
    roll: 0.04,
    headX: 0.1,
    headY: 0.38,
    legL: -0.3,
    kneeL: 0.28,
    legR: 0.32,
    kneeR: 0.22,
    legSplay: 0.06,
    hipY: -0.045,
    armR: -0.275,
    armRy: 0.942,
    armRz: -0.75,
    elbowR: -1.976,
    armL: -1.128,
    armLy: -0.407,
    armLz: 0.168,
    elbowL: -0.713,
    wpnX: 0.735,
    wpnY: -0.235,
    wpnZ: -0.665,
  },
} as const satisfies Record<'crossbow' | 'rifle', WeaponPose>;

/** Shot recoil kickback applied on top of SOL_AIM_POSE (`recoil` in 0..1; scaled up for rifle, steadier for hero). */
export const SOL_RECOIL = {
  kickCrossbow: 0.095,
  kickRifle: 0.19,
  heroMul: 0.85,
  wpnLift: -0.21,
  armLift: -0.14,
  elbowFlex: -0.2,
  leanBack: -0.13,
  headNod: -0.08,
} as const satisfies Record<string, number>;

/** Leg gait curve parameters (gait.ts): hip swing harmonics, swing-phase knee flex, pelvis bob keeping feet planted. */
export interface GaitTable {
  readonly legAmp: number;
  readonly legHarm2: number;
  readonly legBias: number;
  readonly kneeBase: number;
  readonly kneeAmp1: number;
  readonly kneePhase1: number;
  readonly kneeAmp2: number;
  readonly kneePhase2: number;
  readonly kneeMin: number;
  readonly hipBobBase: number;
  readonly hipBobAmp: number;
}

/** Soldier walk cycle: leg swing, knee flex / heel strike, hip sway & bob, counter-swinging arm, weapon carry. */
export const SOL_WALK = {
  legAmp: -0.46,
  legHarm2: 0.04,
  legBias: -0.03,
  kneeBase: 0.38,
  kneeAmp1: 0.48,
  kneePhase1: 0.32,
  kneeAmp2: 0.14,
  kneePhase2: 0.5,
  kneeMin: 0.06,
  hipBobBase: -0.055,
  hipBobAmp: 0.059,
  hipSway: 0.022,
  leanBase: 0.1,
  leanBob: 0.022,
  rollAmp: 0.035,
  twistAmp: 0.14,
  headCounter: 0.72,
  armLAmp: 0.52,
  armLBias: -0.06,
  armLz: 0.08,
  elbowLBase: -0.5,
  elbowLSwing: -0.42,
  armRBase: -0.18,
  armRAmp: -0.18,
  armRy: 0.05,
  armRz: -0.14,
  elbowRBase: -0.82,
  elbowRAmp: -0.1,
  wpnX: -0.268,
  wpnY: -0.119,
  wpnZ: -0.096,
} as const satisfies Record<string, number>;

/** Death fall timing and angles (death-fall.ts): buckle, tip over, limbs and head as the body lands. */
export interface FallTable {
  readonly buckleT: number;
  readonly tipStart: number;
  readonly tipEnd: number;
  readonly tip: number;
  readonly knee: number;
  readonly hipY: number;
  readonly lean: number;
  readonly armBack: number;
  readonly armFwd: number;
  readonly elbow: number;
  readonly headBack: number;
  readonly headFwd: number;
}

/** Left/right limb ratios shared by every death fall (death-fall.ts): kneeR, legL/R vs knee, armR, elbowR. */
export const FALL_SIDE = {
  kneeR: 0.8,
  legL: -0.4,
  legR: -0.3,
  armR: 0.85,
  elbowR: 1.2,
} as const satisfies Record<string, number>;

/** Soldier death: knees give, a stagger forward, then the soldier falls on his back, arms thrown out. */
export const SOL_FALL = {
  buckleT: 0.25,
  tipStart: 0.12,
  tipEnd: 0.6,
  tip: 1.5,
  knee: 0.7,
  hipY: -0.1,
  lean: 0.3,
  armBack: -2.1,
  armFwd: -2.8,
  elbow: -0.5,
  headBack: -0.35,
  headFwd: 0.35,
} as const satisfies FallTable;

/** Hit flinch of a soldier: torso and head snap back, knees give (arms follow the torso, so the grip holds). The view
 *  packs the 0..1 flinch into aBlend.w beside the style id: w = style + flinch × encode. */
export const SOL_FLINCH = {
  time: 0.3,
  encode: 0.4,
  lean: -0.14,
  headX: -0.28,
  twist: 0.1,
  knee: 0.12,
  hipY: -0.02,
} as const satisfies Record<string, number>;

/** How a hero's cloak (or sash) moves in the sim modes (pose-kit.ts simCape). rest: sway rate (rad / s), size, base
 *  lift; walk: lift by stride size, base; hit: lift by the blow; dead: slack fall rate, drop; wave: at rest, walking,
 *  added by the blow; phase: wave phase rate; vary: time offset per unit of the figure's variation. */
export interface CapeLook {
  vary: number;
  rest: readonly [number, number, number];
  walk: readonly [number, number];
  hit: number;
  dead: readonly [number, number];
  wave: readonly [number, number, number];
  phase: number;
}
