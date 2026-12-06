// Vertex deforms: deform any geometry in place, blobGeo (seamless deformed sphere), lumpy as a ready-made deform.
import { fbm3 } from '@wc3dev/core';
import * as THREE from 'three/webgpu';
import { smoothNormals } from './normals.ts';

export type Deform = (v: THREE.Vector3) => void;

/** Moves every vertex of `g` by `fn` (in place), then smooth normals; returns `g`. */
export function deform(g: THREE.BufferGeometry, fn: Deform): THREE.BufferGeometry {
  const p = g.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    fn(v);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  smoothNormals(g);
  return g;
}

/**
 * Lat-long unit sphere sharing its seam and pole vertices: exactly what mergeVertices makes of a SphereGeometry
 * (vertices numbered by first use in the index), without hashing every position.
 */
function sphereGrid(w: number, h: number): THREE.BufferGeometry {
  const n = 2 + (h - 1) * w;
  const remap = new Int32Array(n).fill(-1);
  const pos = new Float32Array(n * 3);
  let next = 0;
  const vert = (ix: number, iy: number): number => {
    const key = iy === 0 ? 0 : iy === h ? n - 1 : 1 + (iy - 1) * w + (ix % w);
    if (remap[key] === -1) {
      // SphereGeometry's own arithmetic, so the floats match it bit for bit
      const phi = (ix / w) * Math.PI * 2;
      const y = Math.cos((iy / h) * Math.PI);
      const ring = Math.sqrt(1 - y * y);
      pos.set([-ring * Math.cos(phi), y, ring * Math.sin(phi)], next * 3);
      remap[key] = next++;
    }
    return remap[key];
  };
  const idx: number[] = [];
  for (let iy = 0; iy < h; iy++)
    for (let ix = 0; ix < w; ix++) {
      if (iy !== 0) idx.push(vert(ix + 1, iy), vert(ix, iy), vert(ix + 1, iy + 1));
      if (iy !== h - 1) idx.push(vert(ix, iy), vert(ix, iy + 1), vert(ix + 1, iy + 1));
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

/** Sphere of w × h segments, each vertex moved by `fn`; smooth normals, no uv. */
export function blobGeo(fn: Deform, w = 128, h = 96): THREE.BufferGeometry {
  return deform(sphereGrid(w, h), fn);
}

/** Ellipsoid scale with noisy bumps. */
export const lumpy =
  (sx: number, sy: number, sz: number, amt = 0.08, f = 2.5, seed = 0): Deform =>
  (v) => {
    const s = 1 + amt * fbm3(v.x * f + seed, v.y * f, v.z * f, 3);
    v.set(v.x * sx * s, v.y * sy * s, v.z * sz * s);
  };
