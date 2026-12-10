// Shared pose record helpers (POSE_KEYS, lerpRec) plus firebearer (纵火兵) living idle and overhand throw cycle.
import type { PoseAngles } from '@wc3dev/figure';
import { float, mix, sin, smoothstep } from 'three/tsl';
import type * as THREE from 'three/webgpu';
import { FIRE_IDLE_POSE, FIRE_THROW_POSE, FIRE_THROW_TIMING, FIRE_WIND_POSE } from './data/firebearer-pose.ts';
import { SOL_IDLE_MOTION, type WeaponPose } from './data/pose.ts';
import { GU } from './uniforms.ts';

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
function staticRec(t: WeaponPose): PoseRec {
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

/** Firebearer overhand throw phase (0..3) from the shot clock: wind-up 0->1, whip throw 1->2, recovery 2->3. */
export function fireThrowPhase(st: number, cd: number): number {
  const M = FIRE_THROW_TIMING;
  if (st < M.throwT) return 1 + st / M.throwT;
  if (cd < M.windT) return 1 - cd / M.windT;
  if (st < M.throwT + M.recoverT) return 2 + (st - M.throwT) / M.recoverT;
  return 0;
}

/**
 * Firebearer living idle: cradles glowing fire-pot with chest breathing, subtle weight shift and vigilant head scan.
 */
export function fireIdle(vr: F): PoseRec {
  const M = SOL_IDLE_MOTION;
  const t = GU.uTime.add(vr.mul(24));
  const br = sin(t.mul(M.breathHz));
  const sh = sin(t.mul(M.shiftHz).add(vr.mul(9)));
  const I = staticRec(FIRE_IDLE_POSE);
  I.armL = I.armL.add(br.mul(M.breathArm));
  I.armR = I.armR.add(br.mul(M.breathArm));
  I.lean = I.lean.add(br.mul(M.breathLean));
  I.hipY = I.hipY.add(br.mul(M.breathHipY));
  I.hipX = sh.mul(0.008);
  I.headY = I.headY.add(sin(t.mul(M.scanHz).add(vr.mul(15))).mul(M.scanHeadY));
  return I;
}

/** Firebearer overhand throw cycle driven by phase s in aBlend.z. */
export function firebearerAttack(s: F): PoseRec {
  const rest = staticRec(FIRE_IDLE_POSE);
  const wind = lerpRec(rest, staticRec(FIRE_WIND_POSE), smoothstep(0, 1, s));
  const hit = lerpRec(wind, staticRec(FIRE_THROW_POSE), smoothstep(1, 2, s));
  return lerpRec(hit, rest, smoothstep(2, 3, s));
}
