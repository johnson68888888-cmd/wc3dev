// firebearer (持火者) gaits (TSL): the overhand torch-throw phase clock, the idle breath and the throw swing.
import { sin } from 'three/tsl';
import type * as THREE from 'three/webgpu';
import { FIRE_IDLE_POSE, FIRE_THROW_POSE, FIRE_THROW_TIMING, FIRE_WIND_POSE } from '../data/firebearer-pose.ts';
import { SOL_IDLE_MOTION } from '../data/pose.ts';
import { breathe, type PoseRec, poseRec, swingPhase, swingRec } from '../render/pose-kit.ts';
import { GU } from '../render/uniforms.ts';

type F = THREE.Node<'float'>;

/** Firebearer overhand throw phase (0..3) from the shot clock: wind-up 0->1, whip throw 1->2, recovery 2->3. */
export function fireThrowPhase(st: number, cd: number): number {
  const M = FIRE_THROW_TIMING;
  return swingPhase(st, cd, M.throwT, M.windT, M.recoverT);
}

/**
 * Firebearer living idle: cradles glowing fire-pot with chest breathing, subtle weight shift and vigilant head scan.
 */
export function fireIdle(vr: F): PoseRec {
  const M = SOL_IDLE_MOTION;
  const t = GU.uTime.add(vr.mul(24));
  const br = sin(t.mul(M.breathHz));
  const sh = sin(t.mul(M.shiftHz).add(vr.mul(9)));
  const I = poseRec(FIRE_IDLE_POSE);
  breathe(I, br, M);
  I.lean = I.lean.add(br.mul(M.breathLean));
  I.hipX = sh.mul(0.008);
  I.headY = I.headY.add(sin(t.mul(M.scanHz).add(vr.mul(15))).mul(M.scanHeadY));
  return I;
}

/** Firebearer overhand throw cycle driven by phase s in aBlend.z. */
export function firebearerAttack(s: F): PoseRec {
  return swingRec(poseRec(FIRE_IDLE_POSE), poseRec(FIRE_WIND_POSE), poseRec(FIRE_THROW_POSE), s);
}
