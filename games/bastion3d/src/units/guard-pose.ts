// Guardsman (盾卫) gaits (TSL) for figure crowdPosition: shield-up idle, march, broadsword slash, death and flinch.
import type { CrowdAnim, PoseAngles } from '@wc3dev/figure';
import { sin } from 'three/tsl';
import type * as THREE from 'three/webgpu';
import { FOOTMAN_SLASH_POSE, FOOTMAN_WIND_POSE } from '../data/firebearer-pose.ts';
import { GUARD_IDLE_POSE, GUARD_MOTION, GUARD_READY_POSE } from '../data/hero-pose.ts';
import { breathe, type PoseRec, poseRec, swingPhase, swingRec } from '../render/pose-kit.ts';
import { GU } from '../render/uniforms.ts';
import { blendLive, CARRY, soldierWalk } from './soldier-pose.ts';

type F = THREE.Node<'float'>;

/** Shield-up rest with slow breathing in the arms and hips. */
function idle(vr: F): PoseRec {
  const M = GUARD_MOTION;
  const br = sin(GU.uTime.add(vr.mul(24)).mul(M.breathHz));
  const I = poseRec(GUARD_IDLE_POSE);
  breathe(I, br, M);
  return I;
}

/** Guardsman broadsword slash + shield thrust by phase s (aBlend.z, see guardSwing). */
function swing(s: F): PoseRec {
  return swingRec(poseRec(GUARD_READY_POSE), poseRec(FOOTMAN_WIND_POSE), poseRec(FOOTMAN_SLASH_POSE), s);
}

/** The guardsman's `crowdPosition` pose: idle, athletic shield march, sword slash, death and flinch. */
export function guardPose(A: PoseAngles, anim: CrowdAnim): void {
  const I = idle(anim.vr);
  const W = soldierWalk(anim.ph);
  const sway = sin(anim.ph);
  for (const k of CARRY) W[k] = I[k];
  W.armL = I.armL.add(sway.mul(0.085));
  W.armR = I.armR.sub(sway.mul(0.11));
  W.twist = W.twist.mul(0.65);
  blendLive(A, anim, I, W, swing(anim.b2));
}

/** Swing phase for aBlend.z (swing above) from the sim's blow clock: st s since the last blow landed, cd s until
 *  the next may land. Strike then recovery after a blow, the wind-up over the last windT s of the cooldown. */
export function guardSwing(st: number, cd: number): number {
  const M = GUARD_MOTION;
  return swingPhase(st, cd, M.strikeT, M.windT, M.recoverT);
}
