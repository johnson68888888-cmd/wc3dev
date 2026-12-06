// Boss limbs: arms (shoulder spikes, shackle chain, clawed hand) and digitigrade legs sized for the leg IK.

import { fbm3 } from '@wc3dev/core';
import { add, blobGeo, joint, lumpy, spike, tubeGeo, V3, type Vec3 } from '@wc3dev/procgeo';
import * as THREE from 'three/webgpu';
import { seg } from './detail.ts';
import type { BruteMats } from './mats.ts';

/** Thigh and shin length (the leg IK solves for these). */
export const B_L1 = 1.15;
export const B_L2 = 1.05;

export interface BossArm {
  sh: THREE.Group;
  el: THREE.Group;
  wr: THREE.Group;
  fingers: THREE.Group[];
  thumb: THREE.Group;
}
export interface BossLeg {
  th: THREE.Group;
  kn: THREE.Group;
  an: THREE.Group;
}

/** Arm on side `s` (1 left, -1 right); its hanging chain joint is pushed to `chains`. */
export function buildArm(M: BruteMats, spine: THREE.Group, s: number, chains: THREE.Group[]): BossArm {
  const sh = joint(spine, [s * 1.02, 1.92, 0.0]);
  add(sh, blobGeo(lumpy(0.5, 0.46, 0.52, 0.1, 2.6, s * 2), seg(56), seg(40)), M.flesh, [s * 0.1, 0.02, 0]);
  const upper: Vec3[] = [
    [0, 0.05, 0],
    [s * 0.04, -0.45, 0.04],
    [0, -1.0, 0],
    [0, -1.55, 0],
  ];
  const upperR = (t: number): number => 0.23 + 0.16 * (1 - t) ** 1.6 + 0.07 * Math.exp(-(((t - 0.42) / 0.16) ** 2));
  add(sh, tubeGeo(upper, upperR, { lump: 0.12, freq: 2.5, seed: s * 3, tub: seg(64), rad: seg(36) }), M.flesh);
  for (let k = 0; k < 3; k++) {
    const p: Vec3 = [s * (0.28 + 0.06 * k), 0.32 - 0.12 * k, -0.12 + 0.16 * k];
    spike(sh, p, new V3(s * 0.8, 1, -0.2), 0.6 - 0.12 * k, 0.11, M.bone, 0.3);
  }
  const el = joint(sh, [0, -1.55, 0]);
  buildForearm(M, el, s, chains);
  const wr = joint(el, [0, -1.42, 0.02]);
  const hand = joint(wr);
  hand.rotation.y = s * 1.2;
  add(hand, blobGeo(lumpy(0.3, 0.3, 0.17, 0.1, 3), seg(40), seg(30)), M.flesh, [0, -0.24, 0.02]);
  const fingers = [-0.17, -0.06, 0.05, 0.16].map((x, i) => buildFinger(M, hand, x, i));
  return { sh, el, wr, fingers, thumb: buildThumb(M, hand) };
}
function buildForearm(M: BruteMats, el: THREE.Group, s: number, chains: THREE.Group[]): void {
  add(el, blobGeo(lumpy(0.27, 0.27, 0.27, 0.1), seg(32), seg(24)), M.flesh, [0, 0, -0.04]);
  const pts: Vec3[] = [
    [0, 0, 0],
    [0, -0.5, 0.04],
    [0, -1.05, 0.04],
    [0, -1.42, 0.02],
  ];
  const r = (t: number): number => 0.2 + 0.13 * Math.sin(Math.PI * Math.min(1, t * 1.15)) * (1 - t * 0.3);
  add(el, tubeGeo(pts, r, { lump: 0.11, freq: 2.8, seed: s * 5 + 2, tub: seg(64), rad: seg(36) }), M.flesh);
  spike(el, [0, -0.05, -0.18], new V3(0, -0.35, -1), 0.55, 0.1, M.bone, 0.2);
  add(el, new THREE.TorusGeometry(0.27, 0.055, seg(14), seg(56)), M.metalL, [0, -1.18, 0.03], [Math.PI / 2, 0, 0]);
  const ch = joint(el, [0, -1.2, 0.3]);
  ch.userData.ph = s * 1.7;
  for (let i = 0; i < 6; i++) {
    const link = new THREE.TorusGeometry(0.075, 0.02, seg(8), seg(20));
    add(ch, link, M.metalL, [0, -0.11 * i, 0], [0, i % 2 ? Math.PI / 2 : 0, Math.PI / 2], [1, 1.35, 1]);
  }
  chains.push(ch);
}
function buildFinger(M: BruteMats, hand: THREE.Group, x: number, i: number): THREE.Group {
  const f = joint(hand, [x, -0.46, 0.02]);
  f.rotation.z = x * 0.7;
  const flesh: Vec3[] = [
    [0, 0.05, 0],
    [0, -0.18, 0.04],
    [0, -0.34, 0.1],
  ];
  const claw: Vec3[] = [
    [0, -0.32, 0.09],
    [0, -0.48, 0.17],
    [0, -0.57, 0.33],
  ];
  const fleshR = (t: number): number => 0.075 - 0.02 * t;
  add(f, tubeGeo(flesh, fleshR, { tub: seg(20), rad: seg(14), lump: 0.08, freq: 6, seed: i, cap1: false }), M.flesh);
  const clawR = (t: number): number => 0.062 * (1 - t) ** 0.9 + 0.002;
  add(f, tubeGeo(claw, clawR, { tub: seg(24), rad: seg(12), lump: 0.02, cap1: false }), M.horn);
  return f;
}
function buildThumb(M: BruteMats, hand: THREE.Group): THREE.Group {
  const th = joint(hand, [0, -0.25, 0.16]);
  th.rotation.set(0.6, 0, 0);
  const flesh: Vec3[] = [
    [0, 0, 0],
    [0, -0.15, 0.08],
    [0, -0.26, 0.18],
  ];
  const claw: Vec3[] = [
    [0, -0.25, 0.17],
    [0, -0.33, 0.27],
    [0, -0.33, 0.4],
  ];
  add(
    th,
    tubeGeo(flesh, (t) => 0.08 - 0.02 * t, { tub: seg(16), rad: seg(14), lump: 0.08, cap1: false }),
    M.flesh,
  );
  add(
    th,
    tubeGeo(claw, (t) => 0.06 * (1 - t) + 0.002, { tub: seg(16), rad: seg(10), lump: 0.02, cap1: false }),
    M.horn,
  );
  return th;
}

/** Leg on side `s` (1 left, -1 right): thigh, knee and ankle joints with hoof-like foot and toe claws. */
export function buildLeg(M: BruteMats, hips: THREE.Group, s: number): BossLeg {
  const th = joint(hips, [s * 0.55, -0.08, 0], 'ZYX');
  const thigh: Vec3[] = [
    [0, 0.1, 0],
    [s * 0.03, -0.4, 0.05],
    [0, -0.85, 0.02],
    [0, -1.15, 0],
  ];
  const thighR = (t: number): number => 0.27 + 0.17 * (1 - t) ** 1.3 + 0.05 * Math.exp(-(((t - 0.3) / 0.2) ** 2));
  add(th, tubeGeo(thigh, thighR, { lump: 0.1, freq: 2.3, seed: s * 7 + 1, tub: seg(56), rad: seg(36) }), M.flesh);
  const kn = joint(th, [0, -B_L1, 0]);
  add(kn, blobGeo(lumpy(0.26, 0.26, 0.26, 0.12), seg(32), seg(24)), M.flesh, [0, 0, 0.04]);
  spike(kn, [0, 0.02, 0.2], new V3(0, 0.4, 1), 0.38, 0.09, M.bone, 0.2);
  const shin: Vec3[] = [
    [0, 0, 0],
    [0, -0.35, -0.06],
    [0, -0.75, -0.02],
    [0, -B_L2, 0],
  ];
  const shinR = (t: number): number => 0.17 + 0.13 * Math.exp(-(((t - 0.3) / 0.25) ** 2)) + 0.06 * (1 - t);
  add(kn, tubeGeo(shin, shinR, { lump: 0.1, freq: 2.6, seed: s * 9, tub: seg(56), rad: seg(32) }), M.flesh);
  const an = joint(kn, [0, -B_L2, 0]);
  buildFoot(M, an, s);
  return { th, kn, an };
}
function buildFoot(M: BruteMats, an: THREE.Group, s: number): void {
  const foot = (v: THREE.Vector3): void => {
    let Y = v.y;
    if (Y < -0.5) Y = -0.5 + (Y + 0.5) * 0.3;
    const k = 1 + 0.08 * fbm3(v.x * 3, v.y * 3, v.z * 3 + s, 3);
    v.set(v.x * 0.3 * k, Y * 0.17 * k, v.z * 0.48 * k);
  };
  add(an, blobGeo(foot, seg(48), seg(36)), M.flesh, [0, -0.16, 0.2]);
  for (let i = -1; i <= 1; i++) {
    const pts: Vec3[] = [
      [0.12 * i, -0.2, 0.52],
      [0.15 * i, -0.22, 0.68],
      [0.17 * i, -0.29, 0.82],
    ];
    add(
      an,
      tubeGeo(pts, (t) => 0.07 * (1 - t) + 0.002, { tub: seg(16), rad: seg(10), lump: 0.02, cap1: false }),
      M.horn,
    );
  }
  spike(an, [0, -0.1, -0.2], new V3(0, 0.25, -1), 0.3, 0.07, M.horn, 0.15);
}
