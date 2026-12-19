// Building shapes: rough boxes, gable prisms, beams between two points, hanging rag shells, sharpened stakes.
import { lerp, noise3, rng, TAU } from '@wc3dev/core';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';
import { deform } from './blob.ts';
import { gridIndex, smoothGeo } from './grid-mesh.ts';
import { merge, twoSided, xf } from './mesh-ops.ts';
import type { Vec3 } from './types.ts';

/** Box with noisy, slightly irregular vertices (stone blocks, planks). */
export function roughBox(w: number, h: number, d: number, amt = 0.03, seg = 4, seed = 0): THREE.BufferGeometry {
  // faces keep their own edge vertices (hard edges); coincident ones get the same noise, so no cracks
  const g = new THREE.BoxGeometry(w, h, d, seg, seg, seg);
  g.deleteAttribute('uv');
  return deform(g, (v) => {
    const { x, y, z } = v;
    v.set(
      x + amt * noise3(x * 3 + seed, y * 3, z * 3),
      y + amt * noise3(x * 3, y * 3 + seed, z * 3 + 7),
      z + amt * noise3(x * 3 + 5, y * 3, z * 3 + seed),
    );
  });
}

/** Gable roof prism: width w (x), height h, depth d (z), centred, base at y = 0. */
export function prismGeo(w: number, h: number, d: number, over = 0.25): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 - over, 0);
  s.lineTo(w / 2 + over, 0);
  s.lineTo(0, h);
  s.lineTo(-w / 2 - over, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: d + over * 2, bevelEnabled: false });
  g.translate(0, 0, -(d + over * 2) / 2);
  g.deleteAttribute('uv');
  return mergeVertices(g);
}

/** Box of cross-section w x h stretched from a to b (beams, braces, rafters, straps, rails). */
export function beamGeo(a: Vec3, b: Vec3, w = 0.12, h = w, amt = 0.01): THREE.BufferGeometry {
  const A = new THREE.Vector3(...a);
  const B = new THREE.Vector3(...b);
  const d = B.clone().sub(A);
  const len = d.length();
  const g = amt > 0 ? roughBox(w, h, len, amt, 2, a[0] * 5 + a[2] * 3) : new THREE.BoxGeometry(w, h, len);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize());
  g.applyMatrix4(new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)));
  return g;
}

export interface RagOpts {
  /** ragged bottom edge: random extra length */
  jag?: number;
  /** gap angle at the front (+z), for open coats */
  open?: number;
  /** ellipse scale */
  sx?: number;
  sz?: number;
  /** extra radius growing with t² */
  flare?: number;
  seg?: number;
  rows?: number;
  seed?: number;
  inset?: number;
  /** hanging folds: `folds` ripples per turn (whole for closed shells), `foldAmp` m deep at the hem */
  folds?: number;
  foldAmp?: number;
}

/** Two-sided shell of revolution hanging from y = 0 to -h, radius r0 -> r1, centred on the y axis. */
export function ragGeo(r0: number, r1: number, h: number, o: RagOpts = {}): THREE.BufferGeometry {
  const seg = o.seg ?? 14;
  const rows = o.rows ?? 3;
  const open = o.open ?? 0;
  const ring = open > 0 ? seg + 1 : seg;
  const pos = ragPositions(r0, r1, h, o, seg, rows, ring);
  return twoSided(smoothGeo(pos, gridIndex(rows, seg, ring, open <= 0)), o.inset ?? 0.006);
}

function ragPositions(
  r0: number,
  r1: number,
  h: number,
  o: RagOpts,
  seg: number,
  rows: number,
  ring: number,
): number[] {
  const jag = o.jag ?? 0;
  const open = o.open ?? 0;
  const sx = o.sx ?? 1;
  const sz = o.sz ?? 1;
  const flare = o.flare ?? 0;
  const folds = o.folds ?? 0;
  const foldAmp = o.foldAmp ?? 0;
  const R = rng(o.seed ?? 7);
  // ragged hem: every other column hangs lower
  const cut = Array.from({ length: ring }, (_, j) => jag * (0.25 + 0.75 * R()) * (j % 2 ? 1 : 0.45));
  const pos: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    const r = lerp(r0, r1, t) + flare * t * t;
    for (let j = 0; j < ring; j++) {
      const a = open / 2 + (j / seg) * (TAU - open);
      const rr = r + foldAmp * Math.sqrt(t) * Math.sin(a * folds);
      const c = cut[j];
      const y = -h * t - (i === rows ? c : c * t * t * 0.5);
      pos.push(Math.sin(a) * rr * sx, y, Math.cos(a) * rr * sz);
    }
  }
  return pos;
}

/** Sharpened stake geometry (palisades), base at y = 0; seed turns it around y. */
export function stakeGeo(h: number, r: number, seed: number, tip = 0.35): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r * 0.9, r, h, 7, 2);
  g.translate(0, h / 2, 0);
  const t = new THREE.ConeGeometry(r * 0.9, tip, 7);
  t.translate(0, h + tip / 2, 0);
  return merge([xf(g, [0, 0, 0], [0, seed, 0]), xf(t, [0, 0, 0], [0, seed, 0])]);
}
