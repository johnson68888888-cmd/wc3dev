// Boss body meshes: hips with trophy skulls, spiked torso with the belly maw, neck, horned head with crown, jaw.

import { fbm3, noise3, rng, smooth, TAU } from '@wc3dev/core';
import { add, blobGeo, cone, joint, lumpy, spike, tubeGeo, V3, type Vec3 } from '@wc3dev/procgeo';
import * as THREE from 'three/webgpu';
import { seg } from './detail.ts';
import type { BruteMats } from './mats.ts';

export interface BossJoints {
  hips: THREE.Group;
  spine: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  jaw: THREE.Group;
}
/** Builds the body joints under `root` (limbs are added by boss-limbs.ts). */
export function buildBossBody(M: BruteMats, root: THREE.Group): { J: BossJoints; eyeLight: THREE.PointLight } {
  const hips = joint(root, [0, 2.28, 0]);
  buildHips(M, hips);
  const spine = joint(hips, [0, 0.18, -0.02]);
  buildTorso(M, spine);
  const neck = joint(spine, [0, 2.22, 0.42]);
  buildNeck(M, neck);
  const head = joint(neck, [0, 0.2, 0.32]);
  const eyeLight = buildHead(M, head);
  buildCrown(M, head);
  const jaw = joint(head, [0, -0.02, 0.1]);
  buildJaw(M, jaw);
  return { J: { hips, spine, neck, head, jaw }, eyeLight };
}

function buildHips(M: BruteMats, hips: THREE.Group): void {
  add(hips, blobGeo(lumpy(0.88, 0.58, 0.7, 0.09, 2.2, 9), seg(96), seg(72)), M.flesh, [0, 0.05, -0.02]);
  add(
    hips,
    new THREE.TorusGeometry(0.86, 0.05, seg(12), seg(96)),
    M.metalL,
    [0, 0.12, 0],
    [Math.PI / 2, 0, 0],
    [1, 0.82, 1],
  );
  trophySkull(M, hips, [0.82, -0.05, 0.25]).rotation.set(0.1, 0.9, 0.15);
  trophySkull(M, hips, [-0.8, -0.08, 0.3]).rotation.set(0.15, -0.8, -0.2);
}
export function trophySkull(M: BruteMats, parent: THREE.Object3D, p: Vec3): THREE.Group {
  const g = joint(parent, p);
  const skull = (v: THREE.Vector3): void => {
    const s = 1 + 0.04 * fbm3(v.x * 4, v.y * 4, v.z * 4, 2);
    let Y = v.y;
    if (Y < -0.3) Y = -0.3 + (Y + 0.3) * 0.4;
    v.set(v.x * 0.8 * s, Y * 0.85 * s, v.z * s);
  };
  add(g, blobGeo(skull, seg(40), seg(30)), M.bone, [0, 0, 0], [0, 0, 0], 0.17);
  for (const sx of [-1, 1])
    add(g, new THREE.SphereGeometry(0.045, seg(12), seg(10)), M.dark, [sx * 0.055, 0.02, 0.135]);
  add(g, blobGeo(lumpy(0.6, 0.35, 0.7, 0.05), seg(24), seg(18)), M.bone, [0, -0.1, 0.04], [0.2, 0, 0], 0.12);
  return g;
}

const TC = new V3(0, 1.12, 0);
function torsoDeform(v: THREE.Vector3): void {
  const x = v.x;
  const y = v.y;
  const z = v.z;
  let X = x * 1.18;
  const Y = y * 1.3;
  let Z = z * 0.88;
  X *= 0.78 + 0.22 * smooth(-1.0, 0.4, y);
  Z *= 0.85 + 0.15 * smooth(-1, 0.4, y);
  if (z < 0) Z -= 0.38 * Math.max(0, y) ** 1.5 * -z;
  if (z > 0) Z += 0.18 * Math.exp(-((y - 0.35) ** 2) * 10) * Math.exp(-((Math.abs(x) - 0.45) ** 2) * 8) * z;
  if (z > 0) Z += 0.24 * Math.exp(-((y + 0.45) ** 2) * 6) * z * (1 - Math.abs(x));
  X *= 1 + 0.18 * smooth(0.2, 0.9, y);
  const s = 1 + 0.07 * fbm3(x * 2.2 + 3, y * 2.2, z * 2.2, 4) + 0.025 * noise3(x * 9, y * 9, z * 9);
  v.set(X * s, Y * s, Z * s);
}
/** Point on the torso surface in the direction (x, y, z), pushed out along the normal. */
function tp(x: number, y: number, z: number, push = 0): THREE.Vector3 {
  const p = new V3(x, y, z).normalize();
  torsoDeform(p);
  const n = p.clone().normalize();
  return p.add(TC).addScaledVector(n, push);
}
function buildTorso(M: BruteMats, spine: THREE.Group): void {
  add(spine, blobGeo(torsoDeform, seg(160), seg(120)), M.flesh, TC.toArray());
  for (const s of [-1, 1])
    add(
      spine,
      blobGeo(lumpy(0.62, 0.42, 0.52, 0.1, 2.5, s * 4), seg(56), seg(40)),
      M.flesh,
      [s * 0.6, 2.2, -0.14],
      [0, 0, s * -0.35],
    );
  for (let k = 0; k < 8; k++) {
    const y = 0.88 - k * 0.2;
    const p = tp(0, y, -Math.sqrt(Math.max(0.05, 1 - y * y)), -0.04);
    spike(spine, p.toArray(), new V3(0, 0.55, -1), 0.95 - k * 0.08, 0.13 - k * 0.008, M.bone, 0.35);
  }
  for (const s of [-1, 1])
    for (let k = 0; k < 4; k++) {
      const y = 0.7 - k * 0.22;
      const p = tp(s * 0.42, y, -0.8, -0.03);
      spike(spine, p.toArray(), new V3(s * 0.45, 0.5, -1), 0.5 - k * 0.07, 0.085, M.bone, 0.3);
    }
  const r = rng(77);
  for (let k = 0; k < 16; k++) {
    const p = tp((r() - 0.5) * 1.7, r() * 1.5 - 0.5, -0.75 - r() * 0.4, -0.015);
    const s = 0.045 + r() * 0.07;
    add(spine, new THREE.SphereGeometry(1, seg(16), seg(12)), M.pus, p.toArray(), [0, 0, 0], [s, s * 0.8, s]);
  }
  bellyMaw(M, spine);
}
/** The wound in the belly with rib bars across it. */
function bellyMaw(M: BruteMats, spine: THREE.Group): void {
  const wc = tp(Math.cos(0.7), -0.02, Math.sin(0.7));
  const wn = wc.clone().sub(TC).normalize();
  const mouth = blobGeo(lumpy(0.42, 0.55, 0.3, 0.2, 3, 5), seg(40), seg(30));
  add(spine, mouth, M.mouth, wc.clone().addScaledVector(wn, -0.2).toArray(), [0, -0.7, 0]);
  for (let k = 0; k < 4; k++) {
    const y = 0.28 - k * 0.17;
    const ry = Math.sqrt(1 - y * y);
    const pts: Vec3[] = [];
    for (let i = 0; i <= 6; i++) {
      const ph = 0.15 + (i / 6) * 1.1;
      const f = i === 0 || i === 6 ? 0.9 : 1.035;
      const p = tp(Math.cos(ph) * ry, y - Math.sin((i / 6) * Math.PI) * 0.03, Math.sin(ph) * ry);
      pts.push(p.clone().sub(TC).multiplyScalar(f).add(TC).toArray());
    }
    add(
      spine,
      tubeGeo(pts, () => 0.045, { tub: seg(40), rad: seg(10), lump: 0.08, freq: 8, e: 0.05 }),
      M.bone,
    );
  }
}
function buildNeck(M: BruteMats, neck: THREE.Group): void {
  const pts: Vec3[] = [
    [0, -0.3, -0.25],
    [0, -0.05, 0.0],
    [0, 0.18, 0.28],
  ];
  add(
    neck,
    tubeGeo(pts, (t) => 0.38 - 0.08 * t, { lump: 0.12, freq: 3, rad: seg(36), tub: seg(28) }),
    M.flesh,
  );
}

const HC = new V3(0, 0.15, 0.15);
function skullDeform(v: THREE.Vector3): void {
  const x = v.x;
  const y = v.y;
  const z = v.z;
  const X0 = x * 0.95;
  let Y = y * 0.85;
  let Z = z * 1.15;
  if (z > 0) Z += 0.25 * z * smooth(0.2, -0.6, y);
  const brow = Math.exp(-((y - 0.3) ** 2) * 25) * smooth(0.3, 0.9, z);
  Z += 0.2 * brow;
  Y += 0.08 * brow;
  if (y < -0.4) Y = -0.34 + (Y + 0.34) * 0.5;
  const X = X0 * (1 + 0.15 * Math.exp(-((y + 0.05) ** 2) * 15) * smooth(0, 0.6, z));
  const s = 1 + 0.05 * fbm3(x * 3, y * 3 + 5, z * 3, 3) + 0.015 * noise3(x * 12, y * 12, z * 12);
  v.set(X * s * 0.5, Y * s * 0.5, Z * s * 0.5);
}
/** Point on the skull surface in the direction (x, y, z), pushed out along the normal. */
function sp(x: number, y: number, z: number, push = 0): THREE.Vector3 {
  const p = new V3(x, y, z).normalize();
  skullDeform(p);
  const n = p.clone().normalize();
  return p.add(HC).addScaledVector(n, push);
}
/** Skull, eyes, horns, eye glow light, mouth and upper teeth; returns the light (its intensity follows rage). */
function buildHead(M: BruteMats, head: THREE.Group): THREE.PointLight {
  add(head, blobGeo(skullDeform, seg(112), seg(84)), M.flesh, HC.toArray());
  for (const s of [-1, 1]) {
    add(head, new THREE.SphereGeometry(0.085, seg(16), seg(12)), M.dark, sp(s * 0.36, 0.2, 0.9, -0.05).toArray());
    const eye = new THREE.SphereGeometry(0.05, seg(16), seg(12));
    add(head, eye, M.eye, sp(s * 0.36, 0.2, 0.9, -0.035).toArray(), [0, 0, 0], [1, 0.7, 1], false);
    add(head, hornGeo(s), M.horn, [s * 0.25, 0.36, -0.02]);
  }
  const eyeLight = new THREE.PointLight(0xff6a20, 2.5, 3.5, 2);
  eyeLight.position.set(0, 0.25, 0.75);
  head.add(eyeLight);
  add(head, blobGeo(lumpy(0.3, 0.13, 0.42, 0.1, 4), seg(40), seg(30)), M.mouth, [0, -0.1, 0.36]);
  for (let i = 0; i < 11; i++) {
    const a = -1.3 + (i / 10) * 2.6;
    const fang = Math.abs(Math.abs(a) - 0.55) < 0.15;
    const p: Vec3 = [0.3 * Math.sin(a), -0.03, 0.3 + 0.46 * Math.cos(a)];
    cone(head, p, fang ? 0.24 : 0.1, fang ? 0.04 : 0.026, M.bone, true, 8);
  }
  return eyeLight;
}
function hornGeo(s: number): THREE.BufferGeometry {
  const pts: Vec3[] = [
    [0, 0, 0],
    [s * 0.35, 0.15, -0.1],
    [s * 0.7, 0.15, -0.45],
    [s * 0.85, 0.45, -0.85],
    [s * 0.78, 0.88, -1.02],
  ];
  const r = (t: number): number => 0.15 * (1 - t) ** 0.9 + 0.01;
  return tubeGeo(pts, r, { tub: seg(80), rad: seg(24), ridge: 0.07, rf: 13, lump: 0.03, cap1: false, e: 0.06 });
}
function buildCrown(M: BruteMats, head: THREE.Group): void {
  const cr = joint(head, [0, 0.47, 0.04]);
  cr.rotation.x = -0.12;
  add(
    cr,
    new THREE.TorusGeometry(0.31, 0.045, seg(12), seg(72)),
    M.metalL,
    [0, 0, 0],
    [Math.PI / 2, 0, 0],
    [1, 1.15, 1],
  );
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + Math.PI / 2;
    const x = 0.31 * Math.cos(a);
    const z = 0.31 * 1.15 * Math.sin(a);
    const front = Math.max(0, Math.sin(a));
    const m = cone(cr, [x, 0.0, z], (i % 2 ? 0.16 : 0.3) * (0.8 + 0.5 * front), 0.055, M.metalL, false, 5);
    m.rotation.set(0.25 * Math.sin(a), 0, -0.25 * Math.cos(a));
  }
  add(cr, new THREE.OctahedronGeometry(0.055), M.gem, [0, 0.06, 0.37], [0, 0, 0], [1, 1.3, 0.6], false);
}
function buildJaw(M: BruteMats, jaw: THREE.Group): void {
  const shape = (v: THREE.Vector3): void => {
    const x = v.x;
    const y = v.y;
    const z = v.z;
    const s = 1 + 0.07 * fbm3(x * 3 + 2, y * 3, z * 3, 3);
    v.set(x * 0.4 * (1 - 0.35 * smooth(0, 1, z)) * s, y * 0.13 * s, z * 0.5 * s);
  };
  add(jaw, blobGeo(shape, seg(80), seg(56)), M.flesh, [0, -0.13, 0.3]);
  add(jaw, blobGeo(lumpy(0.26, 0.05, 0.36, 0.1, 4), seg(28), seg(20)), M.mouth, [0, -0.06, 0.32]);
  for (let i = 0; i < 10; i++) {
    const a = -1.25 + (i / 9) * 2.5;
    const fang = Math.abs(Math.abs(a) - 0.8) < 0.15;
    const p: Vec3 = [0.28 * Math.sin(a), -0.05, 0.3 + 0.44 * Math.cos(a)];
    cone(jaw, p, fang ? 0.2 : 0.09, fang ? 0.04 : 0.025, M.bone, false, 8);
  }
}
