// Loose water about the landmarks: the tide the shell draws up, and spray where a fall comes down.
import * as T from 'three/webgpu';
import { glide } from './lane.ts';
import type { Spray } from './spray.ts';

export interface Placed {
  group: T.Group;
}
type P3 = readonly [number, number, number];
const spot = new T.Vector3();
export function world(h: Placed, p: P3): [number, number, number] {
  h.group.updateMatrixWorld();
  spot.set(...p).applyMatrix4(h.group.matrixWorld);
  return [spot.x, spot.y, spot.z];
}
/** The shell draws the tide up out of the ground and round itself into its eye. */
export function tide(h: Placed, spray: Spray): void {
  const t = spray.time.value;
  for (let i = 0; i < 96; i++) {
    const u = (t * 0.16 + i / 96) % 1;
    const arm = i % 2 ? Math.PI : 0;
    const turn = arm + u * 7.5;
    const r = (0.36 - 0.33 * glide(u)) * 1;
    const [x, y, z] = world(h, [
      0.2 + 0.05 * Math.sin(u * 3.1),
      -0.33 + 0.53 * glide(u * 1.15) + Math.sin(turn) * r * 0.28,
      Math.cos(turn) * r - 0.03 * u,
    ]);
    spray.melt.gob(x, y, z, -Math.sin(turn) * 13, 3, 0, 0.17 * Math.sin(u * Math.PI) ** 0.6, 0.8 - u * 0.3);
    if (i % 5 === 0) spray.halo(x, y, z, 1.2, 0.22);
  }
}
/** Spray where a fall comes down. */
export function plunge(h: Placed, spray: Spray, p: P3, r: number, n: number): void {
  const t = spray.time.value;
  for (let i = 0; i < n; i++) {
    const u = (t * 0.7 + i / n) % 1;
    const k = i + Math.floor(t * 0.7 + i / n) * 7;
    const turn = Math.sin(k * 5.1) * 1.3;
    const [x, y, z] = world(h, [p[0] + Math.cos(turn) * r, p[1], p[2] + Math.sin(turn) * r]);
    spray.gout(x, y, z, 1.1, 0.9, k, u);
    spray.mist(x, y + 0.4, z, 1.7, k, u);
  }
}
/** Stale air hisses out all round the vault's rim, then rolls down. */
export function vent(s: Spray, x: number, y: number, z: number, a: number, k: number): void {
  for (let i = 0; i < 14; i++) {
    const turn = i * 0.449 + k;
    const r = 1.9 + a * 1.6;
    s.mist(
      x + Math.cos(turn) * r,
      y + Math.sin(turn) * r - a * a,
      z + 0.2 + a * 2.4,
      0.9 + a * 1.4,
      i * 5 + k,
      0.3 + a * 0.55,
    );
  }
}
