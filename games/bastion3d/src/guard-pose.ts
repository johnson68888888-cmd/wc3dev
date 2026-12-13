// Iron guard (铸铁守卫) gaits (TSL) for figure crowdPosition: shield-up idle, the march with shield and hammer held, the
// melee swing (phase in aBlend.z, see guardSwing), the soldiers' death and flinch, and the casts 震地 / 盾墙 / 不屈.
import type { CrowdAnim, PoseAngles } from '@wc3dev/figure';
import { sin, smoothstep, step } from 'three/tsl';
import type * as THREE from 'three/webgpu';
import { HERO_ANIM } from './anim-mode.ts';
import { FOOTMAN_SLASH_POSE, FOOTMAN_WIND_POSE } from './data/firebearer-pose.ts';
import {
  GUARD_BULWARK_POSE,
  GUARD_CAPE,
  GUARD_HIT_POSE,
  GUARD_IDLE_POSE,
  GUARD_MOTION,
  GUARD_READY_POSE,
  GUARD_STOMP_POSE,
  GUARD_TOP_POSE,
  GUARD_UNBOWED_POSE,
} from './data/hero-pose.ts';
import { HERO_VIEW } from './data/view-units.ts';
import {
  breathe,
  castCape,
  castSwitch,
  lerpRec,
  type PoseRec,
  phases,
  poseRec,
  putRec,
  simCape,
  swingPhase,
  swingRec,
} from './pose-kit.ts';
import { blendLive, CARRY, soldierWalk } from './soldier-pose.ts';
import { GU } from './uniforms.ts';

type F = THREE.Node<'float'>;

/** Shield-up rest with slow breathing in the arms and hips. */
function idle(vr: F): PoseRec {
  const M = GUARD_MOTION;
  const br = sin(GU.uTime.add(vr.mul(24)).mul(M.breathHz));
  const I = poseRec(GUARD_IDLE_POSE);
  breathe(I, br, M);
  return I;
}

/** Melee swing by phase s: iron hero performs an overhead hammer slam; guardsman does a sword slash + shield thrust. */
function swing(s: F, footman: F): PoseRec {
  const ready = poseRec(GUARD_READY_POSE);
  const top = lerpRec(poseRec(GUARD_TOP_POSE), poseRec(FOOTMAN_WIND_POSE), footman);
  const hit = lerpRec(poseRec(GUARD_HIT_POSE), poseRec(FOOTMAN_SLASH_POSE), footman);
  return swingRec(ready, top, hit, s);
}

/** Sim modes: idle / athletic march (shield & weapon bob with stride) / distinct swing / death + hero cape. */
function sim(A: PoseAngles, anim: CrowdAnim): void {
  const footman = step(3.5, anim.b3);
  const I = idle(anim.vr);
  const W = soldierWalk(anim.ph);
  const sway = sin(anim.ph);
  for (const k of CARRY) W[k] = I[k];
  W.armL = I.armL.add(sway.mul(0.085));
  W.armR = I.armR.sub(sway.mul(0.11));
  W.twist = W.twist.mul(0.65);
  blendLive(A, anim, I, W, swing(anim.b2, footman));
  simCape(A, anim, GUARD_CAPE);
}

/** 震地: heaves the hammer over the shoulder, slams it into the ground at the release, rises back to rest. */
function stomp(A: PoseAngles, mt: F): void {
  const D = HERO_VIEW.cast.stomp;
  const k = D.release * GUARD_MOTION.stompRaise;
  const { rec: hit, back } = phases(mt, D);
  const up = lerpRec(poseRec(GUARD_READY_POSE), poseRec(GUARD_TOP_POSE), smoothstep(0, k, mt));
  const P = lerpRec(
    poseRec(GUARD_IDLE_POSE),
    lerpRec(up, poseRec(GUARD_STOMP_POSE), smoothstep(k, D.release, mt)),
    back,
  );
  P.lean = P.lean.add(hit.mul(GUARD_MOTION.shake));
  putRec(A, P);
  castCape(A, hit, mt, 0.75, 0.15, 0.3, 0.05, 12);
}

/** 盾墙: braces behind the shield and punches it forward at the release. */
function bulwark(A: PoseAngles, mt: F): void {
  const { c, rec: hit, back } = phases(mt, HERO_VIEW.cast.bulwark);
  const P = lerpRec(poseRec(GUARD_IDLE_POSE), poseRec(GUARD_BULWARK_POSE), c.mul(back));
  P.armL = P.armL.sub(hit.mul(GUARD_MOTION.shake * 2));
  putRec(A, P);
  castCape(A, hit, mt, 0.5, 0.12, 0.22, 0.04, 10);
}

/** 不屈: thrusts the hammer to the sky, head up, the arm shaking with the release. */
function unbowed(A: PoseAngles, mt: F): void {
  const { c, rec: hit, back } = phases(mt, HERO_VIEW.cast.unbowed);
  const P = lerpRec(poseRec(GUARD_IDLE_POSE), poseRec(GUARD_UNBOWED_POSE), c.mul(back));
  P.armR = P.armR.add(hit.mul(GUARD_MOTION.shake));
  P.headX = P.headX.sub(hit.mul(GUARD_MOTION.shake));
  putRec(A, P);
  castCape(A, hit, mt, 0.85, 0.25, 0.35, 0.06, 14);
}

/** The iron guard's `crowdPosition` pose: the sim modes, then its view-only casts (hero-view.ts). */
export function guardPose(A: PoseAngles, anim: CrowdAnim): void {
  castSwitch(A, anim, sim, [
    [HERO_ANIM.stomp, stomp],
    [HERO_ANIM.bulwark, bulwark],
    [HERO_ANIM.unbowed, unbowed],
  ]);
}

/** Swing phase for aBlend.z (swing above) from the sim's blow clock: st s since the last blow landed, cd s until
 *  the next may land. Strike then recovery after a blow, the wind-up over the last windT s of the cooldown. */
export function guardSwing(st: number, cd: number): number {
  const M = GUARD_MOTION;
  return swingPhase(st, cd, M.strikeT, M.windT, M.recoverT);
}
