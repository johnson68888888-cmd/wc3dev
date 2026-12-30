// How much of a model shows the wrong piece of its picture. A reduction that merges the two sides of a texture seam
// leaves triangles whose corners lie in different islands, and they smear foreign colours over the surface.
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/** An edge this many times longer in the picture than usual, for its length on the body, crosses a seam. */
const TORN = 3;
type Numbers = ArrayLike<number>;

/** Share of the surface, in percent, that is torn. */
export function tornArea(position: Numbers, uv: Numbers, index: Numbers): number {
  const stretch = new Float64Array(index.length / 3);
  const area = new Float64Array(stretch.length);
  const span = (a: Numbers, n: number, i: number, j: number) => {
    let sum = 0;
    for (let k = 0; k < n; k++) sum += (a[n * i + k] - a[n * j + k]) ** 2;
    return Math.sqrt(sum);
  };
  for (let f = 0; f < stretch.length; f++) {
    const sides = [0, 1, 2].map((k) => {
      const [i, j] = [index[3 * f + k], index[3 * f + ((k + 1) % 3)]];
      const long = span(position, 3, i, j);
      stretch[f] = Math.max(stretch[f], span(uv, 2, i, j) / (long || 1e-9));
      return long;
    });
    const half = (sides[0] + sides[1] + sides[2]) / 2;
    area[f] = Math.sqrt(Math.max(0, half * (half - sides[0]) * (half - sides[1]) * (half - sides[2])));
  }
  const limit = stretch.toSorted()[stretch.length >> 1] * TORN;
  let torn = 0;
  let all = 0;
  for (const [f, a] of area.entries()) {
    all += a;
    if (stretch[f] > limit) torn += a;
  }
  return (100 * torn) / (all || 1);
}

interface View {
  buffer: number;
  byteOffset?: number;
  byteLength: number;
  byteStride?: number;
  extensions?: { EXT_meshopt_compression?: Packed };
}
interface Packed {
  byteOffset?: number;
  byteLength: number;
  byteStride: number;
  count: number;
  mode: string;
  filter?: string;
}
interface Doc {
  accessors: { bufferView: number; byteOffset?: number; componentType: number; count: number; type: string }[];
  bufferViews: View[];
  meshes: { primitives: { attributes: Record<string, number>; indices: number }[] }[];
}
const KINDS: Record<number, [number, (d: DataView, at: number) => number]> = {
  5120: [1, (d, at) => d.getInt8(at)],
  5121: [1, (d, at) => d.getUint8(at)],
  5122: [2, (d, at) => d.getInt16(at, true)],
  5123: [2, (d, at) => d.getUint16(at, true)],
  5125: [4, (d, at) => d.getUint32(at, true)],
  5126: [4, (d, at) => d.getFloat32(at, true)],
};
const WIDTHS: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

/** The bytes of a view, unpacked when the game's own compression is on it. */
function unpack(view: View, bin: Buffer): Uint8Array {
  const packed = view.extensions?.EXT_meshopt_compression;
  const { byteOffset = 0, byteLength } = packed ?? view;
  const bytes = bin.subarray(byteOffset, byteOffset + byteLength);
  if (!packed) return bytes;
  const out = new Uint8Array(packed.count * packed.byteStride);
  MeshoptDecoder.decodeGltfBuffer(out, packed.count, packed.byteStride, bytes, packed.mode, packed.filter);
  return out;
}

/** The worst torn share among the textured meshes of a glTF binary. */
export async function tornShare(file: string): Promise<number> {
  await MeshoptDecoder.ready;
  const data = readFileSync(file);
  const text = 20 + data.readUInt32LE(12);
  const doc = JSON.parse(data.toString('utf8', 20, text)) as Doc;
  const bin = data.subarray(text + 8);
  const numbers = (id: number) => {
    const a = doc.accessors[id];
    const view = doc.bufferViews[a.bufferView];
    const bytes = unpack(view, bin);
    const [size, read] = KINDS[a.componentType];
    const width = WIDTHS[a.type];
    const stride = view.extensions?.EXT_meshopt_compression?.byteStride ?? view.byteStride ?? size * width;
    const from = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const out = new Float64Array(a.count * width);
    for (let i = 0; i < a.count; i++)
      for (let k = 0; k < width; k++) out[i * width + k] = read(from, (a.byteOffset ?? 0) + i * stride + k * size);
    return out;
  };
  const shares = doc.meshes
    .flatMap((m) => m.primitives)
    .filter((p) => p.attributes.TEXCOORD_0 !== undefined && p.indices !== undefined)
    .map((p) => tornArea(numbers(p.attributes.POSITION), numbers(p.attributes.TEXCOORD_0), numbers(p.indices)));
  return Math.max(0, ...shares);
}

/** What a model may show without being listed, in percent of its surface. */
export const TOLERATED = 2;
const LIST = new URL('torn.txt', import.meta.url);

/** The portable sources, and the game files that were reduced from them. */
export function shipped(): string[] {
  const { assets } = JSON.parse(readFileSync('art/manifest.json', 'utf8')) as {
    assets: { dir: string; game: string | null; gameTriangles?: number }[];
  };
  const files = assets.flatMap((a) => [
    `${a.dir}/source.glb`,
    ...(a.gameTriangles ? [`games/bastion3d/src/assets/${a.game}`] : []),
  ]);
  return [...new Set(files)].sort();
}
/** Models from before the rule, with the share each may keep. */
export function known(): Map<string, number> {
  const rows = readFileSync(LIST, 'utf8')
    .split('\n')
    .filter((l) => l && !l.startsWith('#'));
  return new Map(rows.map((l) => [l.slice(l.indexOf(' ') + 1), Number.parseFloat(l)]));
}
/** Drops what has been repaired and lowers what has improved. It never adds a model or raises a share. */
async function update() {
  const files = new Set(shipped());
  const rows = ['# Models with torn texture seams, percent of the surface. Shrink with node scripts/torn.ts --update'];
  for (const [file, limit] of known()) {
    const share = files.has(file) ? await tornShare(file) : 0;
    if (share > TOLERATED) rows.push(`${Math.min(limit, Math.ceil(share * 10) / 10)} ${file}`);
  }
  writeFileSync(LIST, `${rows.join('\n')}\n`);
}
if (process.argv[1] === import.meta.filename && process.argv.includes('--update')) await update();
