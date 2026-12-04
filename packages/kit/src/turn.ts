// Offsets of kit parts: rotation around y (front = +z) and placement relative to an anchor.
import type { Vec3 } from '@wc3dev/procgeo';

/** p rotated around y by ry (p itself when ry is 0). */
export function rotY(p: Vec3, ry: number): Vec3 {
  if (!ry) return p;
  const c = Math.cos(ry);
  const s = Math.sin(ry);
  return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c];
}

/** Anchor p plus offset o rotated by ry. */
export function at(p: Vec3, o: Vec3, ry: number): Vec3 {
  const q = rotY(o, ry);
  return [p[0] + q[0], p[1] + q[1], p[2] + q[2]];
}
