// Allied Scourge Ghoul (食尸鬼) gaits (TSL): feral hunched prowl idle, loping claw-first sprint, vicious dual-claw
// downward slash. (In figure FK, negative armL/armR pitches forward/up and negative elbowL/elbowR bends forward.)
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
    headX: float(-lean * 0.72),
    headY: Z,
    legL: float(-0.26),
    legR: float(0.24),
    kneeL: float(0.54),
    kneeR: float(0.46),
    legLz: float(0.16),
    legRz: float(-0.16),
    armL: float(armL),
    armLy: float(-0.2),
    armLz: float(0.14),
    elbowL: float(elbow),
    armR: float(armR),
    armRy: float(0.2),
    armRz: float(-0.14),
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
  // Deep predatory crouch: arms reached forward & hooked ready to lunge
  const I = basePose(0.46, -0.78, -0.68, -0.92, 0.08, -0.11);
  I.hipY = I.hipY.add(br.mul(0.018));
  I.armL = I.armL.add(br.mul(0.08));
  I.armR = I.armR.sub(br.mul(0.08));
  I.headY = sin(t.mul(1.2)).mul(0.24);
  return I;
}

function lope(ph: F): PoseRec {
  const W = soldierWalk(ph);
  const sw = sin(ph);
  W.lean = float(0.56).add(abs(sw).mul(0.08));
  W.headX = float(-0.38);
  W.hipY = W.hipY.sub(0.11);
  W.armL = float(-0.88).add(sw.mul(0.62));
  W.armR = float(-0.88).sub(sw.mul(0.62));
  W.elbowL = float(-0.78);
  W.elbowR = float(-0.78);
  W.armLz = float(0.24);
  W.armRz = float(-0.24);
  return W;
}

function claw(s: F): PoseRec {
  const ready = basePose(0.48, -0.86, -0.78, -0.9, -0.12, -0.11);
  const wind = basePose(0.24, -2.05, -1.78, -0.68, -0.46, -0.05);
  const rake = basePose(0.64, -0.34, -0.42, -0.38, 0.56, -0.15);
  const up = mixRec(ready, wind, smoothstep(0, 1, s));
  const down = mixRec(up, rake, smoothstep(1, 2, s));
  return mixRec(down, ready, smoothstep(2, 3, s));
}

/** Allied Ghoul `crowdPosition` pose: hunched feral prowl, loping run and vicious dual-claw slash. */
export function ghoulPose(A: PoseAngles, anim: CrowdAnim): void {
  blendLive(A, anim, idle(anim.vr), lope(anim.ph), claw(anim.b2));
  A.cape.assign(0);
  A.capeWave.assign(0);
  A.capePh.assign(0);
}
