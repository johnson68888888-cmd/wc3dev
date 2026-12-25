// Splitting a GLB into geometry and images.
import { describe, expect, it } from 'vitest';
import { splitGlb } from './glb-split.ts';

/** A GLB of these bytes and JSON, as the model tools write it. */
function glb(json: object, bin: number[]): ArrayBuffer {
  const text = JSON.stringify(json);
  const wide = text.padEnd((text.length + 3) & ~3);
  const out = new ArrayBuffer(28 + wide.length + bin.length);
  const head = new DataView(out);
  for (const [i, v] of [0x46546c67, 2, out.byteLength, wide.length, 0x4e4f534a].entries())
    head.setUint32(i * 4, v, true);
  new Uint8Array(out, 20).set(new TextEncoder().encode(wide));
  head.setUint32(20 + wide.length, bin.length, true);
  head.setUint32(24 + wide.length, 0x004e4942, true);
  new Uint8Array(out, 28 + wide.length).set(bin);
  return out;
}

function read(model: ArrayBuffer): { json: Record<string, never>; bin: (at: number, n: number) => number[] } {
  const head = new DataView(model);
  expect(head.getUint32(8, true)).toBe(model.byteLength);
  const size = head.getUint32(12, true);
  expect(head.getUint32(20 + size, true)).toBe(model.byteLength - 28 - size);
  return {
    json: JSON.parse(new TextDecoder().decode(new Uint8Array(model, 20, size))),
    bin: (at, n) => [...new Uint8Array(model, 28 + size + at, n)],
  };
}

describe('splitGlb', () => {
  it('takes the images out and keeps every other view', () => {
    const { model, images } = splitGlb(
      glb(
        {
          buffers: [{ byteLength: 12 }],
          bufferViews: [
            { buffer: 0, byteOffset: 0, byteLength: 3 },
            { buffer: 0, byteOffset: 4, byteLength: 4 },
            { buffer: 0, byteOffset: 8, byteLength: 2 },
          ],
          images: [{ bufferView: 1 }],
        },
        [1, 2, 3, 0, 91, 92, 93, 94, 7, 8, 0, 0],
      ),
      () => expect.fail('nothing is packed'),
    );
    expect(images.map((i) => [...i])).toEqual([[91, 92, 93, 94]]);
    const { json, bin } = read(model);
    const views = json.bufferViews as { byteOffset: number; byteLength: number }[];
    expect(views.map((v) => bin(v.byteOffset, v.byteLength))).toEqual([[1, 2, 3], [], [7, 8]]);
  });

  it('unpacks a meshopt view and leaves no trace of the extension', () => {
    const packed = { buffer: 0, byteOffset: 4, byteLength: 4, count: 3, byteStride: 2, mode: 'ATTRIBUTES' };
    const { model, images } = splitGlb(
      glb(
        {
          extensionsUsed: ['EXT_meshopt_compression', 'KHR_mesh_quantization'],
          buffers: [{ byteLength: 8 }, { byteLength: 64 }],
          bufferViews: [
            { buffer: 0, byteOffset: 0, byteLength: 2 },
            { buffer: 1, byteOffset: 0, byteLength: 6, extensions: { EXT_meshopt_compression: packed } },
          ],
          images: [{ bufferView: 0 }],
        },
        [50, 51, 0, 0, 1, 2, 3, 4],
      ),
      (out, count, size, source, mode) => {
        expect([count, size, mode, ...source]).toEqual([3, 2, 'ATTRIBUTES', 1, 2, 3, 4]);
        out.fill(9);
      },
    );
    expect([...(images[0] ?? [])]).toEqual([50, 51]);
    const { json, bin } = read(model);
    expect(json.extensionsUsed).toEqual(['KHR_mesh_quantization']);
    expect(json.buffers).toHaveLength(1);
    const view = (json.bufferViews as { buffer: number; byteOffset: number; byteLength: number }[])[1];
    expect(view).toEqual({ buffer: 0, byteOffset: 0, byteLength: 6 });
    expect(bin(0, 6)).toEqual([9, 9, 9, 9, 9, 9]);
  });
});
