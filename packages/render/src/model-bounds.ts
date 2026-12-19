// Culling sphere of a batch of instanced copies: grown in O(1) when a copy leaves it, refit over all copies rarely.
import * as THREE from 'three/webgpu';
import type { DrawPart } from './model-geo.ts';

/** Slack added on every grow / refit, as a fraction of the radius, so small moves stay inside. */
const MARGIN = 0.05;
// one copy's sphere (x, y, z, r): written in place, as doubles returned from a call are boxed
const _s = new Float64Array(4);

/** Sphere around every part of a model in its own space. */
export function modelSphere(parts: readonly DrawPart[]): THREE.Sphere {
  const box = new THREE.Box3();
  for (const p of parts) {
    if (!p.geo.boundingBox) p.geo.computeBoundingBox();
    const own = p.geo.boundingBox as THREE.Box3;
    // three sorts by its centre and would measure every vertex again for it; culling uses the batch's sphere
    p.geo.boundingSphere ??= own.getBoundingSphere(new THREE.Sphere());
    box.union(own);
  }
  return box.getBoundingSphere(new THREE.Sphere());
}

/** Sphere of the copy with matrix a[o..o+15] into `_s`; radius 0 for a zero-scale (hidden) copy. */
function copySphere(local: THREE.Sphere, a: ArrayLike<number>, o: number): void {
  const { x, y, z } = local.center;
  _s[0] = a[o] * x + a[o + 4] * y + a[o + 8] * z + a[o + 12];
  _s[1] = a[o + 1] * x + a[o + 5] * y + a[o + 9] * z + a[o + 13];
  _s[2] = a[o + 2] * x + a[o + 6] * y + a[o + 10] * z + a[o + 14];
  const sx = a[o] * a[o] + a[o + 1] * a[o + 1] + a[o + 2] * a[o + 2];
  const sy = a[o + 4] * a[o + 4] + a[o + 5] * a[o + 5] + a[o + 6] * a[o + 6];
  const sz = a[o + 8] * a[o + 8] + a[o + 9] * a[o + 9] + a[o + 10] * a[o + 10];
  _s[3] = local.radius * Math.sqrt(Math.max(sx, sy, sz));
}

/** Grows `s` to hold the copy with matrix a[o..o+15]; true when it had to grow. */
export function coverCopy(s: THREE.Sphere, local: THREE.Sphere, a: ArrayLike<number>, o: number): boolean {
  copySphere(local, a, o);
  const r = _s[3];
  if (r === 0) return false;
  const c = s.center;
  const dx = _s[0] - c.x;
  const dy = _s[1] - c.y;
  const dz = _s[2] - c.z;
  const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (s.radius >= 0 && d + r <= s.radius) return false;
  if (s.radius < 0 || d + s.radius <= r) {
    c.set(_s[0], _s[1], _s[2]);
    s.radius = r * (1 + MARGIN);
    return true;
  }
  const R = (s.radius + d + r) / 2;
  const k = (R - s.radius) / d;
  c.set(c.x + dx * k, c.y + dy * k, c.z + dz * k);
  s.radius = R * (1 + MARGIN);
  return true;
}

/** Refits `s` around the first `count` copies of matrices `a` (zero-scale copies left out). */
export function fitCopies(s: THREE.Sphere, local: THREE.Sphere, a: ArrayLike<number>, count: number): void {
  let x0 = Number.POSITIVE_INFINITY;
  let y0 = Number.POSITIVE_INFINITY;
  let z0 = Number.POSITIVE_INFINITY;
  let x1 = Number.NEGATIVE_INFINITY;
  let y1 = Number.NEGATIVE_INFINITY;
  let z1 = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < count; i++) {
    copySphere(local, a, i * 16);
    const r = _s[3];
    if (r === 0) continue;
    x0 = Math.min(x0, _s[0] - r);
    y0 = Math.min(y0, _s[1] - r);
    z0 = Math.min(z0, _s[2] - r);
    x1 = Math.max(x1, _s[0] + r);
    y1 = Math.max(y1, _s[1] + r);
    z1 = Math.max(z1, _s[2] + r);
  }
  if (x0 > x1) {
    s.makeEmpty();
    return;
  }
  const c = s.center.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  let R = 0;
  for (let i = 0; i < count; i++) {
    copySphere(local, a, i * 16);
    const r = _s[3];
    if (r === 0) continue;
    const dx = _s[0] - c.x;
    const dy = _s[1] - c.y;
    const dz = _s[2] - c.z;
    R = Math.max(R, Math.sqrt(dx * dx + dy * dy + dz * dz) + r);
  }
  s.radius = R * (1 + MARGIN);
}
