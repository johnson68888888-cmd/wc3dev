// Deformed spheres (seamless): blobGeo with any deform, lumpy as the ready-made one.
import { fbm3 } from '@wc3dev/core';
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export type Deform = (v: THREE.Vector3) => void;

export function blobGeo(fn: Deform, w = 128, h = 96): THREE.BufferGeometry {
  let g: THREE.BufferGeometry = new THREE.SphereGeometry(1, w, h);
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  g = mergeVertices(g);
  const p = g.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    fn(v);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/** Ellipsoid scale with noisy bumps. */
export const lumpy =
  (sx: number, sy: number, sz: number, amt = 0.08, f = 2.5, seed = 0): Deform =>
  (v) => {
    const s = 1 + amt * fbm3(v.x * f + seed, v.y * f, v.z * f, 3);
    v.set(v.x * sx * s, v.y * sy * s, v.z * sz * s);
  };
