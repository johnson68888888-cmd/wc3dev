// firebearer (持火者) gaits (TSL): the overhand torch-throw phase clock, the idle breath and the throw swing.
import { mix, sin, smoothstep } from 'three/tsl';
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
  const inspect = sin(t.mul(0.92)).mul(0.5).add(0.5).pow(4);
  I.armR = I.armR.sub(inspect.mul(0.27));
  I.elbowR = I.elbowR.sub(inspect.mul(0.21));
  I.wpnX = I.wpnX.add(inspect.mul(0.48));
  I.armL = I.armL.sub(inspect.mul(0.35));
  I.headX = I.headX.sub(0.09).add(inspect.mul(0.32));
  I.headY = mix(I.headY, -0.29, inspect);
  return I;
}

/** Firebearer overhand throw cycle driven by phase s in aBlend.z. */
export function firebearerAttack(s: F): PoseRec {
  const phase = smoothstep(0, 0.71, s)
    .add(smoothstep(0.71, 1.08, s))
    .add(smoothstep(1.62, 3, s));
  const p = swingRec(poseRec(FIRE_IDLE_POSE), poseRec(FIRE_WIND_POSE), poseRec(FIRE_THROW_POSE), phase);
  const follow = smoothstep(0.99, 1.69, s).mul(smoothstep(1.69, 2.89, s).oneMinus());
  p.armR = p.armR.add(follow.mul(0.64));
  p.armRy = p.armRy.add(follow.mul(0.42));
  p.lean = p.lean.add(follow.mul(0.12));
  p.headX = p.headX.sub(0.105).sub(
    smoothstep(0.72, 1, s)
      .mul(smoothstep(2, 3, s).oneMinus())
      .mul(0.32),
  );
  return p;
}
