// Skeletal animation tables for soldiers: gait curves, idle breathing, two-handed weapon poses, recoil, blend rates.

/** Soldier weapon style id passed in CrowdMember.b3 (`aBlend.w`) so all soldiers share one shader program. */
export const SOL_STYLE = { crossbow: 0, rifle: 1, hero: 2, firebearer: 3, guardsman: 4, priest: 5 } as const;

/** View-side pose transition rates (1/s) and shot recoil envelope (s). */
export const POSE_BLEND = {
  walkIn: 11,
  walkOut: 9,
  atkIn: 15,
  atkOut: 7,
  recoilRise: 0.035,
  recoilCrossbow: 11,
  settleStart: 0.14,
  settleCrossbow: 0.51,
  settleRifle: 1.52,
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
  kickCrossbow: 0.023,
  kickRifle: 0.052,
  heroMul: 0.85,
  wpnLift: -0.045,
  armLift: -0.044,
  elbowFlex: -0.068,
  leanBack: -0.081,
  headNod: -0.08,
} as const satisfies Record<string, number>;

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
