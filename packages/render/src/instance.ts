// Yaw-only instance transforms written straight into matrix arrays (no scratch Object3D, no quaternion).
import type { InstancedMesh } from 'three/webgpu';

/** Column-major matrix at out[o..o+15]: scale (sx, sy, sz), then turn `yaw` about Y, then move to (x, y, z). */
export function yawMatrix(
  out: Float32Array | number[],
  o: number,
  x: number,
  y: number,
  z: number,
  yaw = 0,
  sx = 1,
  sy = sx,
  sz = sx,
): void {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  out[o] = c * sx;
  out[o + 1] = 0;
  out[o + 2] = -s * sx;
  out[o + 3] = 0;
  out[o + 4] = 0;
  out[o + 5] = sy;
  out[o + 6] = 0;
  out[o + 7] = 0;
  out[o + 8] = s * sz;
  out[o + 9] = 0;
  out[o + 10] = c * sz;
  out[o + 11] = 0;
  out[o + 12] = x;
  out[o + 13] = y;
  out[o + 14] = z;
  out[o + 15] = 1;
}

/** Instance i of `mesh` at (x, y, z), turned `yaw` about Y, scaled (sx, sy, sz); set needsUpdate after the batch. */
export function setInstance(
  mesh: InstancedMesh,
  i: number,
  x: number,
  y: number,
  z: number,
  yaw = 0,
  sx = 1,
  sy = sx,
  sz = sx,
): void {
  yawMatrix(mesh.instanceMatrix.array as Float32Array, i * 16, x, y, z, yaw, sx, sy, sz);
}
