// The skin weights in every model sum to 1 as stored: the page's loader does not go over them (packages/render
// gltf.ts).
import { closeSync, openSync, readdirSync, readSync } from 'node:fs';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { expect, test } from 'vitest';

const root = new URL('../assets/', import.meta.url);
interface View {
  byteOffset?: number;
  byteLength: number;
  byteStride?: number;
  extensions?: Record<string, View & { count: number; byteStride: number; mode: string; filter?: string }>;
}
interface Doc {
  accessors: { bufferView: number; byteOffset?: number; componentType: number; count: number }[];
  bufferViews: View[];
  meshes?: { primitives: { attributes: Record<string, number> }[] }[];
}
const KINDS = { 5121: [Uint8Array, 255], 5123: [Uint16Array, 65535], 5126: [Float32Array, 1] } as const;

/** Reads only what is asked for: the textures are most of a file. */
function opened<T>(name: string, use: (bytes: (at: number, n: number) => Buffer) => T): T {
  const file = openSync(new URL(name, root), 'r');
  const bytes = (at: number, n: number): Buffer => {
    const out = Buffer.alloc(n);
    readSync(file, out, 0, n, at);
    return out;
  };
  try {
    return use(bytes);
  } finally {
    closeSync(file);
  }
}
/** The furthest a vertex of `name` strays from a sum of 1. */
const stray = (name: string): number =>
  opened(name, (bytes) => {
    const size = bytes(12, 4).readUInt32LE();
    const doc = JSON.parse(bytes(20, size).toString()) as Doc;
    const start = 28 + size;
    const ids = (doc.meshes ?? []).flatMap((m) => m.primitives.map((p) => p.attributes.WEIGHTS_0));
    let most = 0;
    for (const id of new Set(ids.filter((i) => i !== undefined))) {
      const a = doc.accessors[id];
      const view = doc.bufferViews[a.bufferView];
      const packed = view.extensions?.EXT_meshopt_compression;
      const from = packed ?? view;
      let data: Uint8Array = bytes(start + (from.byteOffset ?? 0), from.byteLength);
      if (packed) {
        data = new Uint8Array(packed.count * packed.byteStride);
        const source = bytes(start + (packed.byteOffset ?? 0), packed.byteLength);
        MeshoptDecoder.decodeGltfBuffer(data, packed.count, packed.byteStride, source, packed.mode, packed.filter);
      }
      const [Kind, one] = KINDS[a.componentType as keyof typeof KINDS];
      const w = new Kind(new Uint8Array(data.subarray(a.byteOffset ?? 0)).buffer);
      const step = (from.byteStride ?? 4 * Kind.BYTES_PER_ELEMENT) / Kind.BYTES_PER_ELEMENT;
      for (let i = 0; i < a.count * step; i += step)
        most = Math.max(most, Math.abs((w[i] + w[i + 1] + w[i + 2] + w[i + 3]) / one - 1));
    }
    return most;
  });

test('the skin weights of every model sum to 1', async () => {
  await MeshoptDecoder.ready;
  const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.glb'));
  expect(files.length).toBeGreaterThan(100);
  expect(files.filter((f) => stray(f) > 1e-5)).toEqual([]);
});
