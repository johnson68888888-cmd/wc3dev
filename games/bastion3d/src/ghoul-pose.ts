// Allied Scourge Ghoul (食尸鬼) gaits (TSL): feral hunched prowl idle, loping claw-first sprint, wild dual-claw rake.
import type { CrowdAnim, PoseAngles } from '@wc3dev/figure';
import { abs, float, mix, sin, smoothstep } from 'three/tsl';
import type * as THREE from 'three/webgpu';
import { POSE_KEYS, type PoseRec } from './firebearer-pose.ts';
import { blendLive, soldierWalk } from './soldier-pose.ts';
import { GU } from './uniforms.ts';

type F = THREE.Node<'float'>;
const Z = float(0);

function basePose(lean: number, armL: number, armR: number, elbow: number, twist: number, hipY: number): PoseRec {
  return {
    lean: float(lean),
    twist: float(twist),
    roll: Z,
    hipX: Z,
    hipY: float(hipY),
    headX: float(-lean * 0.65),
    headY: Z,
    legL: float(0.24),
    legR: float(-0.22),
    kneeL: float(0.45),
    kneeR: float(0.42),
    legLz: float(0.14),
    legRz: float(-0.14),
    armL: float(armL),
    armLy: float(-0.18),
    armLz: float(0.24),
    elbowL: float(elbow),
    armR: float(armR),
    armRy: float(0.18),
    armRz: float(-0.24),
    elbowR: float(elbow),
    wpnX: Z,
    wpnY: Z,
    wpnZ: Z,
    wpnRecoil: Z,
    fall: Z,
    sink: Z,
  };
}

function mixRec(a: PoseRec, b: PoseRec, k: F): PoseRec {
  const r = {} as PoseRec;
  for (const key of POSE_KEYS) r[key] = mix(a[key], b[key], k);
  return r;
}

function idle(vr: F): PoseRec {
  const t = GU.uTime.add(vr.mul(19));
  const br = sin(t.mul(2.8));
  const I = basePose(0.36, 0.72, 0.68, 0.78, 0.05, -0.08);
  I.hipY = I.hipY.add(br.mul(0.018));
  I.armL = I.armL.add(br.mul(0.08));
  I.armR = I.armR.sub(br.mul(0.08));
  I.headY = sin(t.mul(1.1)).mul(0.22);
  return I;
}

function lope(ph: F): PoseRec {
  const W = soldierWalk(ph);
  const sw = sin(ph);
  W.lean = float(0.52).add(abs(sw).mul(0.08));
  W.headX = float(-0.32);
  W.hipY = W.hipY.sub(0.1);
  W.armL = float(0.85).add(sw.mul(0.65));
  W.armR = float(0.85).sub(sw.mul(0.65));
  W.elbowL = float(0.68);
  W.elbowR = float(0.68);
  W.armLz = float(0.22);
  W.armRz = float(-0.22);
  return W;
}

function claw(s: F): PoseRec {
  const ready = basePose(0.4, 0.82, 0.78, 0.76, -0.1, -0.09);
  const wind = basePose(0.22, 1.95, 1.75, 0.55, -0.45, -0.04);
  const rake = basePose(0.58, 0.35, 0.48, 0.28, 0.52, -0.14);
  const up = mixRec(ready, wind, smoothstep(0, 1, s));
  const down = mixRec(up, rake, smoothstep(1, 2, s));
  return mixRec(down, ready, smoothstep(2, 3, s));
}

/** Allied Ghoul `crowdPosition` pose: hunched feral prowl, loping run and dual-claw rake. */
export function ghoulPose(A: PoseAngles, anim: CrowdAnim): void {
  blendLive(A, anim, idle(anim.vr), lope(anim.ph), claw(anim.b2));
  A.cape.assign(0);
  A.capeWave.assign(0);
  A.capePh.assign(0);
}
