// Building shapes: rough boxes, beams between two points, sharpened stakes.
import { noise3 } from '@wc3dev/core';
import * as THREE from 'three/webgpu';
import { deform } from './blob.ts';
import { merge, xf } from './mesh-ops.ts';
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

/** Sharpened stake geometry (palisades), base at y = 0; seed turns it around y. */
export function stakeGeo(h: number, r: number, seed: number, tip = 0.35): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r * 0.9, r, h, 7, 2);
  g.translate(0, h / 2, 0);
  const t = new THREE.ConeGeometry(r * 0.9, tip, 7);
  t.translate(0, h + tip / 2, 0);
  return merge([xf(g, [0, 0, 0], [0, seed, 0]), xf(t, [0, 0, 0], [0, seed, 0])]);
}
