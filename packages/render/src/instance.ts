// Instance lists refilled per frame: yaw-only or aimed transforms written straight into the matrix array (no scratch
// Object3D, no quaternion) and uploads of only the instances in use.
import {
  type BufferAttribute,
  type BufferGeometry,
  type InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InstancedMesh,
  type InterleavedBuffer,
  InterleavedBufferAttribute,
  type Mesh,
} from 'three/webgpu';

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

/** Column-major matrix at out[o..o+15]: uniform scale `s`, +z turned toward (dx, dy, dz) with +y up (as three's
 *  Object3D.lookAt), then moved to (x, y, z). Straight up or down keeps +x; a zero direction keeps +z. */
export function aimMatrix(
  out: Float32Array | number[],
  o: number,
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
  s = 1,
): void {
  const l = Math.sqrt(dx * dx + dy * dy + dz * dz);
  const zx = l > 0 ? dx / l : 0;
  const zy = l > 0 ? dy / l : 0;
  const zz = l > 0 ? dz / l : 1;
  // x = up × z, y = z × x
  const xl = Math.sqrt(zz * zz + zx * zx);
  const xx = xl > 1e-6 ? zz / xl : 1;
  const xz = xl > 1e-6 ? -zx / xl : 0;
  out[o] = xx * s;
  out[o + 1] = 0;
  out[o + 2] = xz * s;
  out[o + 3] = 0;
  out[o + 4] = zy * xz * s;
  out[o + 5] = (zz * xx - zx * xz) * s;
  out[o + 6] = -zy * xx * s;
  out[o + 7] = 0;
  out[o + 8] = zx * s;
  out[o + 9] = zy * s;
  out[o + 10] = zz * s;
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

/** One reused range per attribute: lists refilled per frame would otherwise allocate one per attribute per frame
 *  (the backends read start / count during the upload, then clear the list). */
const FIRST = new WeakMap<BufferAttribute | InterleavedBuffer, { start: number; count: number }>();

/** Marks only the first n array elements of `attr` for upload. n = 0 uploads nothing (a range of length 0 would
 *  upload the whole array on WebGL: `bufferSubData` reads 0 as "to the end"). */
export function uploadFirst(attr: BufferAttribute | InterleavedBuffer, n: number): void {
  attr.clearUpdateRanges();
  if (n <= 0) return;
  let r = FIRST.get(attr);
  if (!r) {
    r = { start: 0, count: 0 };
    FIRST.set(attr, r);
  }
  r.count = n;
  attr.updateRanges.push(r);
  attr.needsUpdate = true;
}

/** Marks item i of `attr` (itemSize values) for upload, keeping ranges marked since the last upload: for slots
 *  written now and then (a ring of decals), not whole lists refilled per frame (`uploadFirst`). */
export function uploadItem(attr: BufferAttribute, i: number): void {
  attr.addUpdateRange(i * attr.itemSize, attr.itemSize);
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

/** Pack values that always change together into one vertex buffer. The shader sees ordinary named attributes.
 * A plain Mesh with InstancedBufferGeometry has no matrix stream. Its shader supplies the entire pose. */
export class InstanceRows {
  readonly data: Float32Array;
  private readonly buffer: InstancedInterleavedBuffer;
  private n = 0;

  constructor(geo: BufferGeometry, capacity: number, fields: Record<string, 1 | 2 | 3 | 4>) {
    const stride = Object.values(fields).reduce<number>((sum, size) => sum + size, 0);
    if (!stride || capacity < 1) throw Error('Empty instance layout');
    this.data = new Float32Array(capacity * stride);
    this.buffer = new InstancedInterleavedBuffer(this.data, stride);
    let offset = 0;
    for (const [name, size] of Object.entries(fields)) {
      geo.setAttribute(name, new InterleavedBufferAttribute(this.buffer, size, offset));
      offset += size;
    }
  }

  /** Float offset of the next row, or -1 when full. Fill the entire row before end(). */
  take(): number {
    return this.n < this.buffer.count ? this.n++ * this.buffer.stride : -1;
  }

  /** Publish the active prefix and immediately make the slots available to the next frame. */
  end(mesh: InstancedMesh | Mesh<InstancedBufferGeometry>): void {
    if (mesh instanceof InstancedMesh) showInstances(mesh, this.n);
    else {
      mesh.visible = this.n > 0;
      mesh.geometry.instanceCount = this.n;
    }
    uploadFirst(this.buffer, this.n * this.buffer.stride);
    this.n = 0;
  }
}
