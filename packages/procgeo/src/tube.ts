// Tubes along a Catmull-Rom spine (limbs, horns, spikes): radius profile, rounded caps, lumpy flesh. Seamless.
import { fbm3, TAU } from '@wc3dev/core';
import * as THREE from 'three/webgpu';
import { gridIndex, smoothGeo } from './grid-mesh.ts';
import type { Vec3 } from './types.ts';

export interface TubeOpts {
  /** segments along the spine / around it */
  tub?: number;
  rad?: number;
  /** ellipse scale of the cross-section */
  sx?: number;
  sz?: number;
  /** lumpy displacement amount and noise frequency */
  lump?: number;
  freq?: number;
  seed?: number;
  /** ring ridges: amount and count along the tube */
  ridge?: number;
  rf?: number;
  cap0?: boolean;
  cap1?: boolean;
  /** cap length as a fraction of the whole tube */
  e?: number;
  /** the spine is a loop (belts, collars, rims): the last point joins the first, no caps, no seam */
  closed?: boolean;
}

export function tubeGeo(pts: readonly Vec3[], rfn: (t: number) => number, o: TubeOpts = {}): THREE.BufferGeometry {
  const tub = o.tub ?? 64;
  const rad = o.rad ?? 32;
  const closed = o.closed ?? false;
  const curve = new THREE.CatmullRomCurve3(
    pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
    closed,
    'centripetal',
  );
  const pos = ringPositions(curve, rfn, o, tub, rad);
  const idx = gridIndex(tub, rad, rad, true, true);
  // a loop has `tub` rings: the indices of ring `tub` point back at ring 0
  return smoothGeo(pos, closed ? idx.map((i) => i % (tub * rad)) : idx);
}

function ringPositions(
  curve: THREE.CatmullRomCurve3,
  rfn: (t: number) => number,
  o: TubeOpts,
  tub: number,
  rad: number,
): Float32Array {
  const ridge = o.ridge ?? 0;
  const rf = o.rf ?? 0;
  const closed = o.closed ?? false;
  const cap0 = !closed && (o.cap0 ?? true);
  const cap1 = !closed && (o.cap1 ?? true);
  const e = o.e ?? 0.12;
  const fr = curve.computeFrenetFrames(tub, closed);
  const rings = closed ? tub : tub + 1;
  const ring = ringWriter(o, rad, new Float32Array(rings * rad * 3));
  const P = new THREE.Vector3();
  for (let i = 0; i < rings; i++) {
    const t = i / tub;
    curve.getPointAt(t, P);
    const r = rfn(t) * capScale(t, cap0, cap1, e) * (1 + ridge * Math.sin(t * rf * Math.PI * 2));
    ring.write(P, fr.normals[i], fr.binormals[i], r);
  }
  return ring.pos;
}

/** Writes successive rings of `rad` points (elliptic, lumpy cross-sections) into `pos`. */
type RingWriter = { pos: Float32Array; write(P: THREE.Vector3, N: THREE.Vector3, B: THREE.Vector3, r: number): void };
function ringWriter(o: TubeOpts, rad: number, pos: Float32Array): RingWriter {
  const sx = o.sx ?? 1;
  const sz = o.sz ?? 1;
  const lump = o.lump ?? 0.08;
  const freq = o.freq ?? 2.5;
  const seed = o.seed ?? 0;
  const v = new THREE.Vector3();
  let k = 0;
  const write = (P: THREE.Vector3, N: THREE.Vector3, B: THREE.Vector3, r: number): void => {
    for (let j = 0; j < rad; j++) {
      const a = (j / rad) * TAU;
      const ca = Math.cos(a) * sx;
      const sa = Math.sin(a) * sz;
      v.set(N.x * ca + B.x * sa, N.y * ca + B.y * sa, N.z * ca + B.z * sa);
      let rr = r;
      if (lump) rr *= 1 + lump * fbm3((P.x + v.x * r) * freq + seed, (P.y + v.y * r) * freq, (P.z + v.z * r) * freq, 3);
      pos[k++] = P.x + v.x * rr;
      pos[k++] = P.y + v.y * rr;
      pos[k++] = P.z + v.z * rr;
    }
  };
  return { pos, write };
}

/** Radius scale that rounds the ends: a quarter circle over the first / last `e` of the tube. */
function capScale(t: number, cap0: boolean, cap1: boolean, e: number): number {
  const round = (u: number): number => Math.sqrt(Math.max(0, 1 - (1 - u / e) ** 2));
  if (cap1 && t > 1 - e) return round(1 - t);
  if (cap0 && t < e) return round(t);
  return 1;
}

/** Tapered, slightly bent spike pointing up +y (bend leans it toward +z). */
export function spikeGeo(len: number, r: number, bend = 0.25): THREE.BufferGeometry {
  return tubeGeo(
    [
      [0, 0, 0],
      [0, len * 0.5, len * bend * 0.3],
      [0, len, len * bend],
    ],
    (t) => r * (1 - t) ** 0.85 + 0.003,
    { tub: 24, rad: 14, lump: 0.06, freq: 6, cap1: false },
  );
}
