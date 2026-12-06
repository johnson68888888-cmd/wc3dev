// Instance lists refilled per frame: yaw-only transforms written straight into the matrix array (no scratch
// Object3D, no quaternion) and uploads of only the instances in use.
import type { BufferAttribute, InstancedMesh } from 'three/webgpu';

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

/** Marks only the first n array elements of `attr` for upload (n = 0 uploads nothing). */
export function uploadFirst(attr: BufferAttribute, n: number): void {
  attr.clearUpdateRanges();
  attr.addUpdateRange(0, n);
  attr.needsUpdate = true;
}

/** Draws the first n instances of `mesh`, uploading only their matrices (and colours); hidden at n = 0, since three
 * still issues a draw for count 0. */
export function showInstances(mesh: InstancedMesh, n: number): void {
  mesh.count = n;
  mesh.visible = n > 0;
  uploadFirst(mesh.instanceMatrix, n * 16);
  if (mesh.instanceColor) uploadFirst(mesh.instanceColor, n * 3);
}
