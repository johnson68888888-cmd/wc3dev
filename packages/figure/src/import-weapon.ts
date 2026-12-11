// Imported weapon mounting: finds a long weapon's axes (principal axes of its vertices), its guard (widest slice) and
// grip (on the shorter side of the guard), then places it in the rest-pose hand: blade down (-Y), edge forward (+Z).
import type { Vec3 } from '@wc3dev/procgeo';
import * as THREE from 'three/webgpu';

/** Share of the handle (guard -> pommel) where the hand closes. */
const GRIP_AT = 0.45;
const BINS = 48;

type Pos = THREE.BufferAttribute | THREE.InterleavedBufferAttribute;

/** Principal axes (largest spread first) of the masked vertices about their mean (power iteration). */
function axes(pos: Pos, mask: Uint8Array): { mean: THREE.Vector3; a: THREE.Vector3[] } {
  const mean = new THREE.Vector3();
  let n = 0;
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    if (!mask[i]) continue;
    mean.add(p.fromBufferAttribute(pos, i));
    n++;
  }
  mean.divideScalar(n);
  const c = new THREE.Matrix3().set(0, 0, 0, 0, 0, 0, 0, 0, 0);
  const e = c.elements;
  for (let i = 0; i < pos.count; i++) {
    if (!mask[i]) continue;
    p.fromBufferAttribute(pos, i).sub(mean);
    const v = [p.x, p.y, p.z];
    for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) e[k * 3 + r] += v[r] * v[k];
  }
  const a1 = power(c, new THREE.Vector3(0.3, 1, 0.2));
  const a2 = power(c, new THREE.Vector3(1, 0.1, 0.3), a1);
  return { mean, a: [a1, a2, new THREE.Vector3().crossVectors(a1, a2).normalize()] };
}

/** Dominant eigenvector of symmetric m, kept orthogonal to `not`. */
function power(m: THREE.Matrix3, v: THREE.Vector3, not?: THREE.Vector3): THREE.Vector3 {
  for (let k = 0; k < 64; k++) {
    if (not) v.addScaledVector(not, -v.dot(not));
    v.applyMatrix3(m).normalize();
  }
  if (not) v.addScaledVector(not, -v.dot(not)).normalize();
  return v;
}

/** Along a1: the widest slice (guard) and the extent on each side; returns [guard, handle end] coordinates. */
function guardAndPommel(pos: Pos, mask: Uint8Array, mean: THREE.Vector3, a: THREE.Vector3[]): [number, number] {
  const p = new THREE.Vector3();
  let lo = Number.POSITIVE_INFINITY;
  let hi = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < pos.count; i++) {
    if (!mask[i]) continue;
    const t = p.fromBufferAttribute(pos, i).sub(mean).dot(a[0]);
    lo = Math.min(lo, t);
    hi = Math.max(hi, t);
  }
  const wide = new Float32Array(BINS);
  for (let i = 0; i < pos.count; i++) {
    if (!mask[i]) continue;
    p.fromBufferAttribute(pos, i).sub(mean);
    const b = Math.min(BINS - 1, Math.floor(((p.dot(a[0]) - lo) / (hi - lo)) * BINS));
    wide[b] = Math.max(wide[b], Math.abs(p.dot(a[1])));
  }
  const g = wide.indexOf(Math.max(...wide));
  const guard = lo + ((g + 0.5) / BINS) * (hi - lo);
  return [guard, guard - lo < hi - guard ? lo : hi];
}

/** Moves the masked weapon vertices so the grip sits at `grip`, the blade runs down -Y and its flat faces X. */
export function mountWeapon(geo: THREE.BufferGeometry, mask: Uint8Array, grip: Vec3): void {
  const pos = geo.getAttribute('position');
  const nrm = geo.getAttribute('normal');
  const { mean, a } = axes(pos, mask);
  const [guard, pommel] = guardAndPommel(pos, mask, mean, a);
  const down = Math.sign(guard - pommel);
  const at = mean.clone().addScaledVector(a[0], guard + (pommel - guard) * GRIP_AT);
  // weapon frame -> figure frame: blade direction (down * a0) -> -Y, guard width a1 -> +Z (x picked to keep it a
  // rotation, not a mirror)
  const x = a[2].clone().multiplyScalar(-down);
  const from = new THREE.Matrix4().makeBasis(x, a[0].clone().multiplyScalar(-down), a[1]).transpose();
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    if (!mask[i]) continue;
    p.fromBufferAttribute(pos, i).sub(at).applyMatrix4(from);
    pos.setXYZ(i, p.x + grip[0], p.y + grip[1], p.z + grip[2]);
    if (nrm) nrm.setXYZ(i, ...p.fromBufferAttribute(nrm, i).applyMatrix4(from).normalize().toArray());
  }
}
