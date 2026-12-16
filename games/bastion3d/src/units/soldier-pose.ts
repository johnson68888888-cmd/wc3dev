// Soldier GPU pose (TSL): breathing idle, biomechanical walk (hero: two-handed carry), aiming + recoil, blending.
import type { CrowdAnim, PoseAngles } from '@wc3dev/figure';
import { clamp, cos, float, fract, max, mix, sin, step } from 'three/tsl';
import type * as THREE from 'three/webgpu';
import { FIRE_IDLE_POSE } from '../data/firebearer-pose.ts';
import {
  POSE_BLEND,
  SOL_AIM_POSE,
  SOL_FALL,
  SOL_FLINCH,
  SOL_IDLE_MOTION,
  SOL_IDLE_POSE,
  SOL_RECOIL,
  SOL_WALK,
  type WeaponPose,
} from '../data/pose.ts';
import { deathFall } from '../render/death-fall.ts';
import { gaitBob, gaitKnee, gaitLeg } from '../render/gait.ts';
import { dieWeight, lerpRec, POSE_KEYS, type PoseKey, type PoseRec } from '../render/pose-kit.ts';
import { GU } from '../render/uniforms.ts';
import { firebearerAttack, fireIdle } from './firebearer-pose.ts';

type F = THREE.Node<'float'>;

const Z = float(0);

/** Blend between the crossbow and rifle static pose tables for field `k`. */
const wp = (t: Record<'crossbow' | 'rifle', WeaponPose>, k: keyof WeaponPose, rifle: F): F =>
  mix(float(t.crossbow[k]), float(t.rifle[k]), rifle);

/** Soldier idle pose: relaxed two-handed low-ready with breathing, gentle weight shift and vigilant head scan. */
function soldierIdle(vr: F, rifle: F): PoseRec {
  const M = SOL_IDLE_MOTION;
  const T = SOL_IDLE_POSE;
  const t = GU.uTime.add(vr.mul(24));
  const br = sin(t.mul(M.breathHz));
  const sh = sin(t.mul(M.shiftHz).add(vr.mul(9)));
  const scan = t.mul(M.scanHz).add(vr.mul(15));
  const sc = mix(sin(scan.mul(1.6).add(sin(scan.mul(3.2)).mul(0.6))), sin(scan.mul(0.71)).mul(0.57), rifle);
  const watch = sc.mul(M.watchTurn);
  const lift = br.mul(M.sightLift).mul(rifle);
  const sc2 = sin(t.mul(M.scanHz * 0.63).add(vr.mul(7)));
  const sp = wp(T, 'legSplay', rifle);
  return {
    legL: wp(T, 'legL', rifle).add(sh.mul(0.025)),
    legR: wp(T, 'legR', rifle).sub(sh.mul(0.025)),
    legLz: sp,
    legRz: sp.negate(),
    kneeL: wp(T, 'kneeL', rifle).add(max(Z, sh).mul(M.shiftKnee)),
    kneeR: wp(T, 'kneeR', rifle).add(max(Z, sh.negate()).mul(M.shiftKnee)),
    armL: wp(T, 'armL', rifle).add(br.mul(M.breathArm)).sub(lift),
    armR: wp(T, 'armR', rifle).add(br.mul(M.breathArm)).sub(lift),
    armLy: wp(T, 'armLy', rifle),
    armRy: wp(T, 'armRy', rifle),
    armLz: wp(T, 'armLz', rifle),
    armRz: wp(T, 'armRz', rifle),
    elbowL: wp(T, 'elbowL', rifle).sub(br.mul(M.breathArm * 0.8)),
    elbowR: wp(T, 'elbowR', rifle).sub(br.mul(M.breathArm * 0.8)),
    wpnX: wp(T, 'wpnX', rifle),
    wpnY: wp(T, 'wpnY', rifle),
    wpnZ: wp(T, 'wpnZ', rifle),
    wpnRecoil: Z,
    lean: wp(T, 'lean', rifle).add(br.mul(M.breathLean)),
    twist: wp(T, 'twist', rifle).add(sh.mul(M.shiftTwist)).add(watch),
    roll: sh.mul(M.shiftRoll),
    headX: wp(T, 'headX', rifle).add(sc2.mul(M.scanHeadX)).sub(0.095),
    headY: wp(T, 'headY', rifle).add(sc.mul(M.scanHeadY)),
    hipX: sh.mul(0.008),
    hipY: wp(T, 'hipY', rifle).add(br.mul(M.breathHipY)),
    fall: Z,
    sink: Z,
  };
}

/** Soldier walk cycle: swing-leg knee flex, heel strike, hip sway & bob, counter-swinging left arm, natural carry. */
export function soldierWalk(ph: F): PoseRec {
  const W = SOL_WALK;
  const pR = ph.add(Math.PI);
  const s = sin(ph);
  const c2 = cos(ph.mul(2));
  const twist = s.mul(W.twistAmp);
  // left arm swings opposite the left leg; elbow flexes deeper on the forward swing
  const armLSwing = s.mul(W.armLAmp);
  const fwdL = max(Z, s.negate());
  return {
    legL: gaitLeg(ph, SOL_WALK),
    legR: gaitLeg(pR, SOL_WALK),
    legLz: float(0.02),
    legRz: float(-0.02),
    kneeL: gaitKnee(ph, SOL_WALK),
    kneeR: gaitKnee(pR, SOL_WALK),
    armL: armLSwing.add(W.armLBias),
    armR: s.mul(W.armRAmp).add(W.armRBase),
    armLy: Z,
    armRy: float(W.armRy),
    armLz: float(W.armLz),
    armRz: float(W.armRz),
    elbowL: float(W.elbowLBase).add(fwdL.mul(W.elbowLSwing)),
    elbowR: float(W.elbowRBase).add(max(Z, s).mul(W.elbowRAmp)),
    wpnX: float(W.wpnX),
    wpnY: float(W.wpnY),
    wpnZ: float(W.wpnZ),
    wpnRecoil: Z,
    lean: float(W.leanBase).add(c2.mul(W.leanBob)),
    twist,
    roll: s.mul(W.rollAmp),
    headX: float(-0.05),
    headY: twist.mul(-W.headCounter),
    hipX: s.mul(W.hipSway),
    hipY: gaitBob(ph, W),
    fall: Z,
    sink: Z,
  };
}

/** Two-handed bladed marksman aim with axial weapon recoil, muzzle lift and upper-body kick absorption. */
function soldierAim(rifle: F, hero: F, recoil: F): PoseRec {
  const T = SOL_AIM_POSE;
  const R = SOL_RECOIL;
  const mul = mix(float(1), float(R.heroMul), hero);
  const rec = max(Z, recoil)
    .mul(mul)
    .mul(mix(0.54, 1, rifle));
  const kick = mix(float(R.kickCrossbow), float(R.kickRifle), rifle).mul(rec);
  const sp = wp(T, 'legSplay', rifle);
  return {
    legL: wp(T, 'legL', rifle),
    legR: wp(T, 'legR', rifle),
    legLz: sp,
    legRz: sp.negate(),
    kneeL: wp(T, 'kneeL', rifle),
    kneeR: wp(T, 'kneeR', rifle),
    armL: wp(T, 'armL', rifle).add(rec.mul(R.armLift)),
    armR: wp(T, 'armR', rifle).add(rec.mul(R.armLift)),
    armLy: wp(T, 'armLy', rifle),
    armRy: wp(T, 'armRy', rifle),
    armLz: wp(T, 'armLz', rifle),
    armRz: wp(T, 'armRz', rifle),
    elbowL: wp(T, 'elbowL', rifle).add(rec.mul(R.elbowFlex * 0.7)),
    elbowR: wp(T, 'elbowR', rifle).add(rec.mul(R.elbowFlex)),
    wpnX: wp(T, 'wpnX', rifle).add(rec.mul(R.wpnLift)),
    wpnY: wp(T, 'wpnY', rifle),
    wpnZ: wp(T, 'wpnZ', rifle),
    wpnRecoil: kick,
    lean: wp(T, 'lean', rifle).add(rec.mul(R.leanBack)),
    twist: wp(T, 'twist', rifle),
    roll: wp(T, 'roll', rifle),
    headX: wp(T, 'headX', rifle).sub(0.12).add(rec.mul(R.headNod)),
    headY: wp(T, 'headY', rifle),
    hipX: Z,
    hipY: wp(T, 'hipY', rifle),
    fall: Z,
    sink: Z,
  };
}

/** Death fall pose applied when mode === ANIM.die. */
function soldierDie(mt: F): PoseRec {
  const P = deathFall(mt, 0, SOL_FALL);
  const f = clamp(mt.mul(2.2), 0, 1);
  return {
    ...P,
    legLz: f.mul(0.1),
    legRz: f.mul(-0.1),
    armLy: Z,
    armRy: Z,
    armLz: f.mul(0.35),
    armRz: f.mul(-0.35),
    wpnX: Z,
    wpnY: Z,
    wpnZ: Z,
    wpnRecoil: Z,
    twist: Z,
    roll: Z,
    headY: Z,
    hipX: Z,
  };
}

/** Arm and weapon keys kept from two-handed guard while walking. */
export const CARRY: readonly PoseKey[] = [
  'armL',
  'armR',
  'armLy',
  'armRy',
  'armLz',
  'armRz',
  'elbowL',
  'elbowR',
  'wpnX',
  'wpnY',
  'wpnZ',
];

/** Evaluates and smoothly blends idle / walk / aim(+recoil or throw) / death on the GPU from per-instance aBlend. */
export function soldierPose(A: PoseAngles, anim: CrowdAnim): void {
  const rifle = step(0.5, anim.b3).mul(step(anim.b3, 1.5));
  const hero = step(1.5, anim.b3).mul(step(anim.b3, 2.5));
  const fire = step(2.5, anim.b3);
  const I = lerpRec(soldierIdle(anim.vr, rifle), fireIdle(anim.vr), fire);
  const W = soldierWalk(anim.ph);
  const bob = sin(anim.ph).mul(0.06);
  for (const k of CARRY) W[k] = mix(W[k], I[k], hero);
  W.armR = mix(W.armR, float(FIRE_IDLE_POSE.armR).add(bob), fire);
  W.elbowR = mix(W.elbowR, float(FIRE_IDLE_POSE.elbowR).sub(bob), fire);
  W.wpnX = mix(W.wpnX, float(FIRE_IDLE_POSE.wpnX), fire);
  W.armL = W.armL.add(bob.mul(hero));
  W.armR = W.armR.sub(bob.mul(hero));
  const ready = lerpRec(soldierAim(rifle, hero, anim.b2), I, clamp(anim.b2.negate(), 0, 1));
  const K = lerpRec(ready, firebearerAttack(anim.b2), fire);
  blendLive(A, anim, I, W, K);
}

/** Blends idle I / walk W / attack K by the aBlend weights, the death fall over them, then the hit flinch. */
export function blendLive(A: PoseAngles, anim: CrowdAnim, I: PoseRec, W: PoseRec, K: PoseRec): void {
  const walkW = clamp(anim.b0, 0, 1);
  const atkW = clamp(anim.b1, 0, 1);
  const dieW = dieWeight(anim.mode);
  const D = soldierDie(anim.mt);
  for (const k of POSE_KEYS) {
    const live = mix(mix(I[k], W[k], walkW), K[k], atkW);
    A[k].assign(mix(live, D[k], dieW));
  }
  flinch(A, fract(anim.b3).div(SOL_FLINCH.encode).mul(dieW.oneMinus()), anim.vr);
}

/** Hit flinch on top of the live pose; `h` (0..1) is unpacked from aBlend.w. */
function flinch(A: PoseAngles, h: F, vr: F): void {
  const K = SOL_FLINCH;
  const e = h.mul(h);
  A.lean.addAssign(e.mul(K.lean));
  A.headX.addAssign(e.mul(K.headX));
  A.twist.addAssign(e.mul(vr.sub(0.5).sign().mul(K.twist)));
  A.kneeL.addAssign(e.mul(K.knee));
  A.kneeR.addAssign(e.mul(K.knee));
  A.hipY.addAssign(e.mul(K.hipY));
}

/** Positive impulse, then a negative recovery weight before settling back on target. */
export function shotEnvelope(st: number, rifle: boolean): number {
  const p = POSE_BLEND;
  const end = rifle ? p.settleRifle : p.settleCrossbow;
  if (st >= end) return 0;
  const rise = Math.min(1, st / p.recoilRise);
  const kick = rise * Math.exp(-Math.max(0, st - p.recoilRise) * (rifle ? p.recoilRifle : p.recoilCrossbow));
  const u = Math.max(0, (st - p.settleStart) / (end - p.settleStart));
  const ease = Math.sin(Math.PI * u);
  return kick * (1 - u) - ease * ease * (rifle ? 0.5 : 0.32);
}

/** Map both field and garrison cooldowns to contact at 55% of the baked attack. */
export function strikePhase(age: number, remaining: number, lag = 0): number {
  const period = Math.max(0.001, age + Math.max(0, remaining));
  return (Math.min(0.999, Math.max(0, age - lag) / period) + 0.55) % 1;
}
