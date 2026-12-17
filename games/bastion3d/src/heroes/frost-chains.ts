// Arc-length sampling keeps the links equally spaced as the ghost leans into its swing.
import * as T from 'three/webgpu';
import type { StrokeInk } from '../fx/strike-batch.ts';
import type { ForgePen } from './forge-pen.ts';

// Chains originate under the pauldrons, end in the guardian's core, and follow neither wrist.
const linkInk: StrokeInk = [
  [-1, 0.018, 0.09, 0.26, 0],
  [-0.66, 0.045, 0.14, 0.45, 0.57],
  [-0.18, 0.19, 0.59, 1.3, 0.82],
  [0.39, 0.51, 1.69, 2.67, 0.9],
  [1, 0.04, 0.21, 0.82, 0],
];
const dimInk: StrokeInk = [
  [-1, 0.085, 0.024, 0.36, 0],
  [-0.61, 0.19, 0.054, 0.58, 0.5],
  [0, 0.51, 0.27, 1.2, 0.79],
  [0.47, 0.55, 0.89, 2.61, 0.8],
  [1, 0.18, 0.06, 0.93, 0],
];
const sealInk: StrokeInk = [
  [-1, 0.025, 0.02, 0.12, 0],
  [-0.73, 0.24, 0.066, 0.6, 0.68],
  [-0.12, 0.3, 0.008, 1.42, 0.87],
  [0.48, 0.65, 0.15, 2.5, 0.9],
  [1, 0.13, 0.042, 0.67, 0],
];
const cordA = new T.Vector3();
const cordB = new T.Vector3();
const hub = new T.Vector3();
const anchor = new T.Vector3();
const pathPts = Array.from({ length: 65 }, () => new T.Vector3());
const lengths = new Float32Array(65);
const mid = new T.Vector3();
const along = new T.Vector3();
const across = new T.Vector3();
const pt = new T.Vector3();
const lastPt = new T.Vector3();
const invRoot = new T.Matrix4();
const jewel = new T.Vector3();
function link(p: ForgePen, side: number, index: number, amp: number, upper: boolean): void {
  along.subVectors(pt, lastPt);
  const pitch = along.length();
  along.normalize();
  mid.lerpVectors(pt, lastPt, 0.5);
  const turn = index % 2 ? 0.86 : -0.65;
  across
    .set(-along.y, along.x, turn * side)
    .addScaledVector(along, -along.z * turn * side)
    .normalize();
  const size = upper ? 1 : 0.85;
  const r = pitch * 0.675;
  const w = 0.037 * size;
  for (let i = 0; i <= 8; i++) {
    const a = (Math.PI * i) / 4;
    const cs = Math.cos(a);
    const sn = Math.sin(a);
    const x = cs * r;
    const y = sn * w;
    const e = 0.016 * size;
    p.row(
      !i,
      mid.x + along.x * x + across.x * y,
      mid.y + along.y * x + across.y * y,
      mid.z + along.z * x + across.z * y,
      e * (cs * along.x + sn * across.x),
      e * (cs * along.y + sn * across.y),
      e * (cs * along.z + sn * across.z),
      upper ? linkInk : dimInk,
      amp * (0.85 + 0.15 * sn),
    );
  }
}
function crystal(p: ForgePen, point: T.Vector3, dir: number, k: number, t: number): void {
  const x = point.x;
  const y = point.y;
  const z = point.z;
  const tip = 0.132;
  const lean = 0.022 * dir * Math.sin(t);
  p.row(true, x + lean, y + tip, z, 0, 0, 0, sealInk, 0);
  p.row(false, x, y, z, 0.072, 0.003, -0.022, sealInk, k);
  p.row(false, x - lean, y - tip, z, 0, 0, 0, sealInk, 0);
  for (let side = -1; side <= 1; side += 2) {
    p.row(true, x + lean, y + tip, z, 0.008, 0, 0.006, linkInk, k);
    p.row(false, x + side * 0.079, y, z, 0.021, 0.01, 0.009, linkInk, k);
    p.row(false, x - lean, y - tip, z, 0.008, 0, 0.006, linkInk, k);
  }
}
export function tethers(p: ForgePen, root: T.Object3D, k: number, mask: T.Object3D, n: T.Object3D): void {
  invRoot.copy(root.matrixWorld).invert();
  hub.setFromMatrixPosition(mask.matrixWorld).applyMatrix4(invRoot);

  n.updateWorldMatrix(true, false);
  anchor.setFromMatrixPosition(n.matrixWorld).applyMatrix4(invRoot);
  p.place(root);
  for (let i = 0; i < 4; i++) {
    tether(p, k, i % 2 ? -1 : 1, i < 2, p.time * 1.36 + i * 0.81);
  }
}
function tether(p: ForgePen, k: number, side: number, upper: boolean, t: number): void {
  cordA.set(
    anchor.x + side * (upper ? 0.175 : 0.145),
    anchor.y - (upper ? 0.065 : 0.41),
    anchor.z - (upper ? 0.125 : 0.15),
  );
  cordB.set(hub.x * 0.69 + side * (upper ? 0.45 : 0.19), hub.y - (upper ? 0.44 : 1.52), hub.z * 0.82 - 0.16);
  for (let j = 0; j <= 64; j++) {
    const u = j / 64;
    const fade = Math.sin(u * Math.PI);
    const v = pathPts[j];
    v.lerpVectors(cordA, cordB, u);
    v.x += side * fade * ((upper ? 1.08 : 0.92) + 0.041 * Math.sin(t - u * 3.4));
    v.y += fade * ((upper ? -0.39 : -0.735) + 0.068 * Math.sin(t - u * 4));
    v.z += fade * ((upper ? -0.29 : -0.55) + 0.05 * Math.cos(t + 0.6));
    if (j) lengths[j] = lengths[j - 1] + v.distanceTo(pathPts[j - 1]);
  }
  hang(p, k, side, upper, t);
}
function hang(p: ForgePen, k: number, side: number, upper: boolean, t: number): void {
  const count = upper ? 32 : 30;
  lastPt.copy(cordA);
  let ix = 1;
  for (let j = 1; j <= count; j++) {
    const u = j / count;
    const d = u * lengths[64];
    while (ix < 64 && lengths[ix] < d) ix++;
    pt.lerpVectors(pathPts[ix - 1], pathPts[ix], (d - lengths[ix - 1]) / (lengths[ix] - lengths[ix - 1]));
    const fade = 1 - T.MathUtils.smoothstep(u, 0.63, 1);
    link(p, side, j, k * fade * 0.59, upper);
    if (j === Math.round(0.49 * count)) jewel.copy(pt);
    lastPt.copy(pt);
  }
  crystal(p, jewel, side, k, t);
  for (let j = 0; j <= 48; j++) {
    const u = j / 48;
    const v = pathPts[Math.floor(u * 64)];
    const glow = k * 0.18 * Math.sin(u * Math.PI);
    const w = 0.085;
    p.row(!j, v.x, v.y, v.z, w, 0.48 * w, 0, upper ? linkInk : dimInk, glow);
  }
}
