// Shared pose tools (TSL) for the figure gaits: pose records and the three-phase melee swing.
import type { PoseAngles } from '@wc3dev/figure';
import { float, mix, smoothstep, step } from 'three/tsl';
import type * as THREE from 'three/webgpu';
import type { WeaponPose } from '../data/pose.ts';
import { ANIM } from '../sim/anim-mode.ts';

type F = THREE.Node<'float'>;
export type PoseKey = Exclude<keyof PoseAngles, 'cape' | 'capeWave' | 'capePh'>;
export type PoseRec = Record<PoseKey, F>;

export const POSE_KEYS: readonly PoseKey[] = [
  'legL',
  'legR',
  'legLz',
  'legRz',
  'kneeL',
  'kneeR',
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
  'wpnRecoil',
  'lean',
  'twist',
  'roll',
  'headX',
  'headY',
  'hipX',
  'hipY',
  'fall',
  'sink',
];

const Z = float(0);

/** Constant PoseRec from a static WeaponPose table. */
export function poseRec(t: WeaponPose): PoseRec {
  const { legSplay, ...rest } = t;
  const r = {
    legLz: float(legSplay),
    legRz: float(-legSplay),
    wpnRecoil: Z,
    hipX: Z,
    fall: Z,
    sink: Z,
  } as unknown as PoseRec;
  for (const [k, v] of Object.entries(rest)) r[k as keyof typeof rest] = float(v);
  return r;
}

/** Linear blend of two PoseRec records by factor k. */
export function lerpRec(a: PoseRec, b: PoseRec, k: F): PoseRec {
  const r = {} as PoseRec;
  for (const key of POSE_KEYS) r[key] = mix(a[key], b[key], k);
  return r;
}

/** Three-phase blow by phase s: ready -> wind 0..1, wind -> hit 1..2, hit -> ready 2..3 (smoothstepped). */
export function swingRec(ready: PoseRec, wind: PoseRec, hit: PoseRec, s: F): PoseRec {
  const up = lerpRec(ready, wind, smoothstep(0, 1, s));
  const down = lerpRec(up, hit, smoothstep(1, 2, s));
  return lerpRec(down, ready, smoothstep(2, 3, s));
}

/** Swing phase for aBlend.z (0..3) from the sim's blow clock: st s since the last blow landed, cd s until the next may
 *  land. Strike then recovery after a blow, the wind-up over the last windT s of the cooldown. */
export function swingPhase(st: number, cd: number, strikeT: number, windT: number, recoverT: number): number {
  if (st < strikeT) return 1 + st / strikeT;
  if (cd < windT) return 1 - cd / windT;
  if (st < strikeT + recoverT) return 2 + (st - strikeT) / recoverT;
  return 0;
}

/** Idle breathing: br (a sine) lifts both arms by `breathArm` and the hips by `breathHipY`. */
export function breathe(I: PoseRec, br: F, M: { breathArm: number; breathHipY: number }): void {
  I.armL = I.armL.add(br.mul(M.breathArm));
  I.armR = I.armR.add(br.mul(M.breathArm));
  I.hipY = I.hipY.add(br.mul(M.breathHipY));
}

/** 1 while the figure plays its death (mode ANIM.die), else 0. */
export const dieWeight = (mode: F): F => step(ANIM.die - 0.5, mode).mul(step(mode, ANIM.die + 0.5));
