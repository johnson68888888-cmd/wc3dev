// Fold and lift the two mirrored wings around fixed shoulder pivots, preserving feather lengths.
import type { Matrix4 } from 'three/webgpu';
import { GOLD_WING } from '../data/forge-art.ts';

export function wingPose(m: Matrix4, side: number, index: number, phase: number, hit: number): void {
  const primary = index < GOLD_WING.flight.length;
  const tilt = Math.sin(phase) * 0.049 + (primary ? 0.096 + index * 0.009 : 0.123) * hit;
  const fold = 0.135 + 0.073 * Math.cos(phase) - 0.255 * hit;
  const ca = Math.cos(tilt);
  const sa = Math.sin(tilt);
  const cb = Math.cos(fold);
  const sb = Math.sin(fold);
  m.set(side * ca * cb, -side * sa, side * ca * sb, 0, sa * cb, ca, sa * sb, 0, -sb, 0, cb, 0, 0, 0, 0, 1);
  const [x, y, z] = GOLD_WING.pivot;
  const e = m.elements;
  e[12] = side * x - (e[0] * x + e[4] * y + e[8] * z);
  e[13] = y - (e[1] * x + e[5] * y + e[9] * z);
  e[14] = z - (e[2] * x + e[6] * y + e[10] * z);
}
