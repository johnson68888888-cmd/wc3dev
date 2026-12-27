// Per-entity on-screen test: the view frustum's 4 side planes flattened once per frame to xz half-planes that hold for
// any height in the map's relief span, so a test is 4 mul-adds with no groundY. No three runtime / DOM.
import type { Frustum } from 'three/webgpu';
import { RELIEF_SPAN } from '../world/heights.ts';

// per side plane: x coefficient, z coefficient, constant (plane's best case over the height span folded in)
const S = new Float64Array(12);

/** Recomputes the footprint from this frame's frustum (camera.ts frustumUpdate) and the current map's relief. */
export function inViewUpdate(f: Frustum): void {
  // entities are tested 1 m above the ground, whose height stays within the corner span
  const lo = RELIEF_SPAN.lo + 1;
  const hi = RELIEF_SPAN.hi + 1;
  for (let k = 0; k < 4; k++) {
    const p = f.planes[k];
    const ny = p.normal.y;
    S[k * 3] = p.normal.x;
    S[k * 3 + 1] = p.normal.z;
    S[k * 3 + 2] = p.constant + Math.max(ny * lo, ny * hi);
  }
}

/** Same four padded planes for a WebGPU uniform. */
export function writeSides(out: Float32Array, offset: number): void {
  for (let i = 0; i < 4; i++) {
    out[offset + 4 * i] = S[i * 3];
    out[offset + 4 * i + 1] = S[i * 3 + 1];
    out[offset + 4 * i + 2] = S[i * 3 + 2];
  }
}

/** Whether a sphere of radius r, 1 m above the ground at (x, z), may be (partly) on screen this frame: true whenever
 *  three's frustum-sphere test is; near / far planes are left out (the camera looks down from above the relief). */
export function inView(x: number, z: number, r: number): boolean {
  return (
    S[0] * x + S[1] * z + S[2] >= -r &&
    S[3] * x + S[4] * z + S[5] >= -r &&
    S[6] * x + S[7] * z + S[8] >= -r &&
    S[9] * x + S[10] * z + S[11] >= -r
  );
}
