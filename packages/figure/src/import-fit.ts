// Imported humanoid meshes: normalise (feet on the ground, facing +Z, given height) and fit the figure rig's joints
// from the mesh alone (legs from a shin slice, hands as the points farthest from the shoulders), in A-, T- or
// arms-down pose.
import type { Vec3 } from '@wc3dev/procgeo';
import type * as THREE from 'three/webgpu';
import { CAPE_PIV, FIG_PIV } from './rig.ts';

/** Height of the standard figure's rest pose (head top, m): joint heights below are shares of it. */
const FIG_H = 1.8;
const R = {
  hip: FIG_PIV[4][1] / FIG_H,
  knee: FIG_PIV[8][1] / FIG_H,
  shoulder: FIG_PIV[2][1] / FIG_H,
  neck: FIG_PIV[1][1] / FIG_H,
  pelvis: FIG_PIV[0][1] / FIG_H,
  shoulderX: FIG_PIV[2][0] / FIG_H,
  capeY: CAPE_PIV[1] / FIG_H,
  capeZ: CAPE_PIV[2] / FIG_H,
} as const;
/** Shares of shoulder -> hand tip at the elbow and the grip. */
const ELBOW_T = 0.4;
const GRIP_T = 0.86;
/** Hand tips closer to the middle than this share of the shoulder's x: the arms hang (no A / T pose). */
const HANG = 1.4;

/** Joints fitted to an imported mesh in its own (normalised) pose. */
export interface HumanoidFit {
  /** height (m) the mesh was scaled to (head and crest top) */
  h: number;
  /** shoulder, elbow, hand tip per side (index 0 left = +x, 1 right) */
  sh: [Vec3, Vec3];
  el: [Vec3, Vec3];
  hand: [Vec3, Vec3];
  /** hip and knee per side */
  hip: [Vec3, Vec3];
  knee: [Vec3, Vec3];
  pelvis: Vec3;
  neck: Vec3;
}

/** Scales and moves `geo` in place: feet at y 0, centred on x / z (ignoring `skip`ped vertices), `h` metres tall. */
export function normaliseHumanoid(geo: THREE.BufferGeometry, h: number, skip?: Uint8Array): void {
  const pos = geo.getAttribute('position');
  const lo = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY];
  const hi = [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY];
  for (let i = 0; i < pos.count; i++) {
    if (skip?.[i]) continue;
    for (let k = 0; k < 3; k++) {
      lo[k] = Math.min(lo[k], pos.getComponent(i, k));
      hi[k] = Math.max(hi[k], pos.getComponent(i, k));
    }
  }
  const s = h / (hi[1] - lo[1]);
  const cx = (lo[0] + hi[0]) / 2;
  const cz = (lo[2] + hi[2]) / 2;
  for (let i = 0; i < pos.count; i++) {
    pos.setXYZ(i, (pos.getX(i) - cx) * s, (pos.getY(i) - lo[1]) * s, (pos.getZ(i) - cz) * s);
  }
  pos.needsUpdate = true;
}

type Pos = THREE.BufferAttribute | THREE.InterleavedBufferAttribute;

/** Mean x of the vertices on side sx in the height band [y0, y1] near the body's middle plane (|z| < zMax). */
function sideMeanX(pos: Pos, sx: number, band: Vec3, skip?: Uint8Array): number {
  let sum = 0;
  let n = 0;
  for (let i = 0; i < pos.count; i++) {
    if (skip?.[i]) continue;
    const x = pos.getX(i);
    const y = pos.getY(i);
    if (x * sx <= 0 || y < band[0] || y > band[1] || Math.abs(pos.getZ(i)) > band[2]) continue;
    sum += x;
    n++;
  }
  return n ? sum / n : sx * 0.1;
}

/** Average of the 0.5 % most lateral side-sx vertices between knee and crown (A / T pose: the finger tips). */
function handTip(pos: Pos, sh: Vec3, sx: number, h: number, skip?: Uint8Array): Vec3 {
  const far: { d: number; i: number }[] = [];
  for (let i = 0; i < pos.count; i++) {
    if (skip?.[i]) continue;
    const x = pos.getX(i) * sx;
    const y = pos.getY(i);
    if (x < Math.abs(sh[0]) || y < h * 0.3 || y > h * 0.95 || Math.abs(pos.getZ(i)) > h * 0.15) continue;
    far.push({ d: x, i });
  }
  far.sort((a, b) => b.d - a.d);
  const top = far.slice(0, Math.max(1, Math.round(far.length * 0.005)));
  const out: [number, number, number] = [0, 0, 0];
  for (const { i } of top) {
    out[0] += pos.getX(i) / top.length;
    out[1] += pos.getY(i) / top.length;
    out[2] += pos.getZ(i) / top.length;
  }
  if (Math.abs(out[0]) > Math.abs(sh[0]) * HANG) return out;
  // arms hang: the rig's own hand height
  return [sh[0], (FIG_PIV[2][1] - 0.73) * (sh[1] / FIG_PIV[2][1]), 0.02 * h];
}

const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/** Crotch height of the standard figure (just below the hip pivots) as a share of its height. */
const CROTCH = 0.49;

/** Lowest height (m) with geometry between the legs (|x|, |z| small): the crotch, unless a robe hides it (null). */
function crotch(pos: Pos, h: number, skip?: Uint8Array): number | null {
  let y = Number.POSITIVE_INFINITY;
  for (let i = 0; i < pos.count; i++) {
    if (skip?.[i] || Math.abs(pos.getX(i)) > h * 0.015 || Math.abs(pos.getZ(i)) > h * 0.03) continue;
    y = Math.min(y, pos.getY(i));
  }
  return y > h * 0.36 && y < h * 0.56 ? y : null;
}

/** Fits the rig's joints to a normalised humanoid (`normaliseHumanoid`) of height h; `skip`: weapon vertices.
 *  Joint heights follow the crotch (horns and crests make the full height a poor ruler) when it is visible. */
export function fitHumanoid(geo: THREE.BufferGeometry, top: number, skip?: Uint8Array): HumanoidFit {
  const pos = geo.getAttribute('position');
  const c = crotch(pos, top, skip);
  const h = c === null ? top : c / CROTCH;
  const legBand: Vec3 = [h * 0.22, h * 0.34, h * 0.08];
  const side = (sx: number) => {
    const hx = Math.abs(sideMeanX(pos, sx, legBand, skip));
    const sh: Vec3 = [sx * R.shoulderX * h, R.shoulder * h, 0];
    const hand = handTip(pos, sh, sx, h, skip);
    return {
      sh,
      el: lerp(sh, hand, ELBOW_T),
      hand,
      hip: [sx * hx, R.hip * h, 0] as Vec3,
      knee: [sx * hx, R.knee * h, 0.01 * h] as Vec3,
    };
  };
  const L = side(1);
  const Rt = side(-1);
  return {
    h: top,
    sh: [L.sh, Rt.sh],
    el: [L.el, Rt.el],
    hand: [L.hand, Rt.hand],
    hip: [L.hip, Rt.hip],
    knee: [L.knee, Rt.knee],
    pelvis: [0, R.pelvis * h, 0],
    neck: [0, R.neck * h, 0.005 * h],
  };
}

/** Grip point of side sx's hand (on the shoulder -> hand tip line). */
export const gripOf = (f: HumanoidFit, k: 0 | 1): Vec3 => lerp(f.sh[k], f.hand[k], GRIP_T);

/** Cape pivot for a fitted mesh of height h (behind the shoulders). */
export const capePivOf = (h: number): Vec3 => [0, R.capeY * h, R.capeZ * h];
