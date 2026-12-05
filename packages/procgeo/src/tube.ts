// Tubes along a Catmull-Rom spine (limbs, horns, spikes): radius profile, rounded caps, lumpy flesh. Seamless.
import { fbm3, TAU } from '@wc3dev/core';
import * as THREE from 'three';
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
}

export function tubeGeo(pts: readonly Vec3[], rfn: (t: number) => number, o: TubeOpts = {}): THREE.BufferGeometry {
  const tub = o.tub ?? 64;
  const rad = o.rad ?? 32;
  const curve = new THREE.CatmullRomCurve3(
    pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
    false,
    'centripetal',
  );
  const pos = ringPositions(curve, rfn, o, tub, rad);
  const idx: number[] = [];
  for (let i = 0; i < tub; i++)
    for (let j = 0; j < rad; j++) {
      const a = i * rad + j;
      const a1 = i * rad + ((j + 1) % rad);
      const b = (i + 1) * rad + j;
      const b1 = (i + 1) * rad + ((j + 1) % rad);
      idx.push(a, a1, b, b, a1, b1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function ringPositions(
  curve: THREE.CatmullRomCurve3,
  rfn: (t: number) => number,
  o: TubeOpts,
  tub: number,
  rad: number,
): Float32Array {
  const sx = o.sx ?? 1;
  const sz = o.sz ?? 1;
  const lump = o.lump ?? 0.08;
  const freq = o.freq ?? 2.5;
  const seed = o.seed ?? 0;
  const ridge = o.ridge ?? 0;
  const rf = o.rf ?? 0;
  const cap0 = o.cap0 ?? true;
  const cap1 = o.cap1 ?? true;
  const e = o.e ?? 0.12;
  const fr = curve.computeFrenetFrames(tub, false);
  const pos = new Float32Array((tub + 1) * rad * 3);
  const P = new THREE.Vector3();
  const v = new THREE.Vector3();
  let k = 0;
  for (let i = 0; i <= tub; i++) {
    const t = i / tub;
    curve.getPointAt(t, P);
    const N = fr.normals[i] as THREE.Vector3;
    const B = fr.binormals[i] as THREE.Vector3;
    let cap = 1;
    if (cap0 && t < e) cap = Math.sqrt(Math.max(0, 1 - (1 - t / e) ** 2));
    if (cap1 && t > 1 - e) cap = Math.sqrt(Math.max(0, 1 - (1 - (1 - t) / e) ** 2));
    let r = rfn(t) * cap;
    if (ridge) r *= 1 + ridge * Math.sin(t * rf * Math.PI * 2);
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
  }
  return pos;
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
