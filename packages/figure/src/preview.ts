// CPU preview of a posed figure (no GPU): orthographic z-buffered raster of the crowd geometry, posed through the same
// FK as the crowd shader, flat-lit with vertex colours, outlined; RGBA out (scripts/model-shots.ts writes PNGs).
import type { Vec3 } from '@wc3dev/procgeo';
import type * as THREE from 'three/webgpu';
import { evalBlendedPoint, type PoseValues } from './fk.ts';

export interface PreviewView {
  /** image size, px */
  w: number;
  h: number;
  /** camera yaw (0: from the front, +z) and pitch (rad, + looks down) */
  yaw: number;
  pitch: number;
  /** world height shown (m) and the point at the image centre */
  span: number;
  at: Vec3;
  /** supersampling factor per axis */
  ss?: number;
}

/** aSkin values drawn unlit (glowing eyes, runes). */
const GLOW_SKINS = new Set([2, 5]);
const LIGHT: Vec3 = norm([0.45, 0.8, 0.55]);
const BG = [34, 36, 42] as const;

function norm(v: Vec3): Vec3 {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

/** Posed vertices projected to screen: x, y, depth in px (larger depth = nearer). */
function project(geo: THREE.BufferGeometry, piv: readonly Vec3[], pose: PoseValues, v: PreviewView): Float32Array {
  const pos = geo.getAttribute('position');
  const part = geo.getAttribute('aPart');
  const p2 = geo.getAttribute('aPart2');
  const s = v.ss ?? 2;
  const k = (v.h * s) / v.span;
  const [cy, sy, cp, sp] = [Math.cos(v.yaw), Math.sin(v.yaw), Math.cos(v.pitch), Math.sin(v.pitch)];
  const out = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const rest: Vec3 = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const q = evalBlendedPoint(pose, piv, part.getX(i), p2 ? p2.getX(i) : 0, p2 ? p2.getY(i) : 0, rest);
    const x = q[0] - v.at[0];
    const y = q[1] - v.at[1];
    const z = q[2] - v.at[2];
    // turn the world by -yaw about y, then tilt by pitch about x: camera looks down -z of view space
    const vx = cy * x - sy * z;
    const vz0 = sy * x + cy * z;
    const vy = cp * y - sp * vz0;
    const vz = sp * y + cp * vz0;
    out[i * 3] = (v.w * s) / 2 + vx * k;
    out[i * 3 + 1] = (v.h * s) / 2 - vy * k;
    out[i * 3 + 2] = vz * k; // same px units as x, y so face normals come out right
  }
  return out;
}

/** Lit colour of a triangle (linear RGB, 0..1) from its vertex colours, face normal and surface flag. */
function shade(geo: THREE.BufferGeometry, ia: number, ib: number, ic: number, n: Vec3, out: Float32Array): void {
  const col = geo.getAttribute('color');
  const skin = geo.getAttribute('aSkin');
  const glow = GLOW_SKINS.has(skin.getX(ia));
  const lam = Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);
  const rim = (1 - Math.abs(n[2])) ** 3 * 0.25;
  const k = glow ? 2.2 : 0.42 + lam * 1.5;
  for (let c = 0; c < 3; c++) {
    const avg = (col.getComponent(ia, c) + col.getComponent(ib, c) + col.getComponent(ic, c)) / 3;
    out[c] = avg * k + rim * 0.35;
  }
}

const srgb = (x: number): number =>
  Math.round(255 * Math.min(1, Math.max(0, x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055)));

interface Target {
  w: number;
  h: number;
  depth: Float32Array;
  rgb: Float32Array;
}

/** Fills one screen triangle into the target with flat colour `c` (z-buffered). */
function fill(t: Target, P: Float32Array, a: number, b: number, c: number, col: Float32Array): void {
  const [ax, ay, az, bx, by, bz, cx, cy, cz] = [
    P[a * 3],
    P[a * 3 + 1],
    P[a * 3 + 2],
    P[b * 3],
    P[b * 3 + 1],
    P[b * 3 + 2],
    P[c * 3],
    P[c * 3 + 1],
    P[c * 3 + 2],
  ];
  const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  if (Math.abs(area) < 1e-9) return;
  const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx)));
  const x1 = Math.min(t.w - 1, Math.ceil(Math.max(ax, bx, cx)));
  const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy)));
  const y1 = Math.min(t.h - 1, Math.ceil(Math.max(ay, by, cy)));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const wa = ((bx - px) * (cy - py) - (by - py) * (cx - px)) / area;
      const wb = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) / area;
      const wc = 1 - wa - wb;
      if (wa < 0 || wb < 0 || wc < 0) continue;
      const z = wa * az + wb * bz + wc * cz;
      const i = y * t.w + x;
      if (z <= t.depth[i]) continue;
      t.depth[i] = z;
      t.rgb.set(col, i * 3);
    }
  }
}

/** Rasterizes every triangle of the posed geometry (both faces; the face toward the camera is lit). */
function raster(geo: THREE.BufferGeometry, P: Float32Array, t: Target): void {
  const idx = geo.index;
  const n = idx ? idx.count : geo.getAttribute('position').count;
  const col = new Float32Array(3);
  for (let f = 0; f < n; f += 3) {
    const a = idx ? idx.getX(f) : f;
    const b = idx ? idx.getX(f + 1) : f + 1;
    const c = idx ? idx.getX(f + 2) : f + 2;
    const e1: Vec3 = [P[b * 3] - P[a * 3], -(P[b * 3 + 1] - P[a * 3 + 1]), P[b * 3 + 2] - P[a * 3 + 2]];
    const e2: Vec3 = [P[c * 3] - P[a * 3], -(P[c * 3 + 1] - P[a * 3 + 1]), P[c * 3 + 2] - P[a * 3 + 2]];
    let nrm = norm([e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]);
    if (nrm[2] < 0) nrm = [-nrm[0], -nrm[1], -nrm[2]];
    shade(geo, a, b, c, nrm, col);
    fill(t, P, a, b, c, col);
  }
}

/** sRGB value of supersample i: background, outline (a depth jump to the right or below) or the lit surface. */
function sample(t: Target, X: number, Y: number, c: number): number {
  const i = Y * t.w + X;
  if (t.depth[i] === Number.NEGATIVE_INFINITY) return BG[c];
  const jump = (j: number): boolean => Math.abs(t.depth[i] - t.depth[j]) > 0.06;
  const line = X + 1 < t.w && Y + 1 < t.h && (jump(i + 1) || jump(i + t.w));
  return srgb(t.rgb[i * 3 + c]) * (line ? 0.35 : 1);
}

/** Downsamples the supersampled target to RGBA, darkening depth edges into an outline. */
function resolve(t: Target, v: PreviewView, s: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(v.w * v.h * 4);
  for (let y = 0; y < v.h; y++) {
    for (let x = 0; x < v.w; x++) {
      const o = (y * v.w + x) * 4;
      for (let c = 0; c < 3; c++) {
        let acc = 0;
        for (let k = 0; k < s * s; k++) acc += sample(t, x * s + (k % s), y * s + Math.floor(k / s), c);
        out[o + c] = acc / (s * s);
      }
      out[o + 3] = 255;
    }
  }
  return out;
}

/** RGBA pixels (row-major, top first) of `geo` posed by `pose` about `piv`, seen from `view`. */
export function previewFigure(
  geo: THREE.BufferGeometry,
  piv: readonly Vec3[],
  pose: PoseValues,
  view: PreviewView,
): Uint8ClampedArray {
  const s = view.ss ?? 2;
  const t: Target = {
    w: view.w * s,
    h: view.h * s,
    depth: new Float32Array(view.w * view.h * s * s),
    rgb: new Float32Array(view.w * view.h * s * s * 3),
  };
  t.depth.fill(Number.NEGATIVE_INFINITY);
  raster(geo, project(geo, piv, pose, view), t);
  return resolve(t, view, s);
}
