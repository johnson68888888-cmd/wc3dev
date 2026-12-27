// Unpacks the quantised attributes of imported models to plain floats, ready to be edited and merged.
import { BufferAttribute, BufferGeometry, InterleavedBufferAttribute, Matrix3, type Mesh, Vector3 } from 'three/webgpu';

type Nine = [number, number, number, number, number, number, number, number, number];

/** What a normalised integer type counts as 1. */
const ONE = new Map<unknown, number>([
  [Int8Array, 127],
  [Uint8Array, 255],
  [Int16Array, 32767],
  [Uint16Array, 65535],
]);

/** Bulk copy raw streams. Divide in double precision before rounding to float, as for interleaved data. */
function contiguous(out: Float32Array, array: BufferAttribute['array'], one: number): void {
  if (one === 1) out.set(array);
  else if (array instanceof Uint16Array || array instanceof Uint8Array) {
    for (let i = 0; i < out.length; i++) out[i] = (array[i] as number) / one;
  } else {
    for (let i = 0; i < out.length; i++) out[i] = Math.max(-1, (array[i] as number) / one);
  }
}

/** The first `size` components of every vertex as floats; `getComponent` in a loop takes about ten times as long. */
export function floatAttribute(
  attribute: BufferAttribute | InterleavedBufferAttribute,
  size: number = attribute.itemSize,
): BufferAttribute {
  const { count, array, normalized } = attribute;
  const mixed = attribute instanceof InterleavedBufferAttribute;
  const stride = mixed ? attribute.data.stride : attribute.itemSize;
  const first = mixed ? attribute.offset : 0;
  const one = normalized ? (ONE.get(array.constructor) ?? 1) : 1;
  const out = new Float32Array(count * size);
  if (stride === size && first === 0) {
    contiguous(out, array, one);
    return new BufferAttribute(out, size);
  }
  const floor = normalized ? -1 : Number.NEGATIVE_INFINITY;
  for (let i = 0; i < count; i++)
    for (let j = 0; j < size; j++) {
      const v = (array[first + i * stride + j] as number) / one;
      // The lowest integer of a signed type lies just below -1.
      out[i * size + j] = Math.max(floor, v);
    }
  return new BufferAttribute(out, size);
}

/** Multiplies the xyz of every vertex by a column-major 3×3 matrix plus an offset; a direction keeps length 1. */
function transform(attribute: BufferAttribute, m: ArrayLike<number>, offset: Vector3 | null): void {
  const { itemSize } = attribute;
  const a = attribute.array as Float32Array;
  const [xx, xy, xz, yx, yy, yz, zx, zy, zz] = Array.from(m) as [...Nine];
  for (let i = 0; i < a.length; i += itemSize) {
    const x = a[i] as number;
    const y = a[i + 1] as number;
    const z = a[i + 2] as number;
    const u = xx * x + yx * y + zx * z;
    const v = xy * x + yy * y + zy * z;
    const w = xz * x + yz * y + zz * z;
    const size = offset ? 1 : Math.sqrt(u * u + v * v + w * w) || 1;
    a[i] = offset ? u + offset.x : u / size;
    a[i + 1] = offset ? v + offset.y : v / size;
    a[i + 2] = offset ? w + offset.z : w / size;
  }
}

/** A loaded mesh's geometry in world space as plain floats, of the vertex channels in `sizes` (name → components).
 *  `BufferGeometry.applyMatrix4` gives the same numbers and takes several times as long. */
export function worldGeometry(mesh: Mesh, sizes: Readonly<Record<string, number>>): BufferGeometry {
  const geo = new BufferGeometry();
  for (const [name, size] of Object.entries(sizes))
    geo.setAttribute(name, floatAttribute(mesh.geometry.getAttribute(name), size));
  geo.setIndex(mesh.geometry.index);
  const world = mesh.matrixWorld;
  const turn = new Matrix3().setFromMatrix4(world).elements;
  const { position, normal, tangent } = geo.attributes as Record<string, BufferAttribute | undefined>;
  if (position) transform(position, turn, new Vector3().setFromMatrixPosition(world));
  if (normal) transform(normal, new Matrix3().getNormalMatrix(world).elements, null);
  if (tangent) transform(tangent, turn, null);
  return geo;
}
