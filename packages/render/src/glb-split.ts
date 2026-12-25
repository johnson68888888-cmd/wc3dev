// Cuts the images out of a GLB, so the page receives geometry only and the textures stay in the worker that read them,
// and unpacks the geometry there too.
const HEADER = 12;
const CHUNK = 8;
const GLB = 0x46546c67;
const JSON_CHUNK = 0x4e4f534a;
const BIN_CHUNK = 0x004e4942;
const pad = (n: number): number => (n + 7) & ~7;

interface View {
  buffer?: number;
  byteOffset?: number;
  byteLength: number;
  extensions?: Record<string, View>;
}
/** What a meshopt view says of its packed bytes. */
interface Packed extends View {
  count: number;
  byteStride: number;
  mode: string;
  filter?: string;
}
/** Meshopt's `decodeGltfBuffer`. */
export type Unpack = (
  out: Uint8Array,
  count: number,
  size: number,
  source: Uint8Array,
  mode: string,
  filter?: string,
) => void;
interface Gltf {
  bufferViews?: View[];
  buffers?: { byteLength: number }[];
  images?: { bufferView: number }[];
  extensionsUsed?: string[];
  extensionsRequired?: string[];
}

export interface SplitGlb {
  /** The same GLB with its image views empty and nothing packed. */
  readonly model: ArrayBuffer;
  /** One file per entry of the GLB's `images`, views into the bytes passed in. */
  readonly images: Uint8Array<ArrayBuffer>[];
}

function pack(json: Gltf, bin: Uint8Array[], size: number): ArrayBuffer {
  const text = new TextEncoder().encode(JSON.stringify(json));
  const jsonSize = pad(text.length);
  const out = new Uint8Array(HEADER + 2 * CHUNK + jsonSize + size);
  const head = new DataView(out.buffer);
  for (const [i, v] of [GLB, 2, out.length, jsonSize, JSON_CHUNK].entries()) head.setUint32(i * 4, v, true);
  out.fill(32, HEADER + CHUNK, HEADER + CHUNK + jsonSize).set(text, HEADER + CHUNK);
  let at = HEADER + CHUNK + jsonSize;
  head.setUint32(at, size, true);
  head.setUint32(at + 4, BIN_CHUNK, true);
  at += CHUNK;
  for (const part of bin) {
    out.set(part, at);
    at += pad(part.length);
  }
  return out.buffer;
}

const MESHOPT = /^(EXT|KHR)_meshopt_compression$/;
const packedIn = (view: View): Packed | undefined =>
  Object.entries(view.extensions ?? {}).find(([name]) => MESHOPT.test(name))?.[1] as Packed | undefined;
const plain = (names?: string[]): string[] | undefined => names?.filter((name) => !MESHOPT.test(name));

export function splitGlb(bytes: ArrayBuffer, unpack: Unpack): SplitGlb {
  const jsonSize = new DataView(bytes).getUint32(HEADER, true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, HEADER + CHUNK, jsonSize))) as Gltf;
  const start = HEADER + 2 * CHUNK + jsonSize;
  const cut = (v: View) => new Uint8Array(bytes, start + (v.byteOffset ?? 0), v.byteLength);
  const views = json.bufferViews ?? [];
  const images = (json.images ?? []).map((image) => cut(views[image.bufferView] as View));
  const imageViews = new Set((json.images ?? []).map((image) => image.bufferView));
  const kept: Uint8Array[] = [];
  let size = 0;
  for (const [i, view] of views.entries()) {
    if (imageViews.has(i)) view.byteLength = 0;
    // a meshopt view has its packed bytes in the extension; the outer one names an empty fallback buffer
    const packed = packedIn(view);
    let part = cut(packed ?? view);
    if (packed) {
      const { count, byteStride, mode, filter } = packed;
      part = new Uint8Array(count * byteStride);
      unpack(part, count, byteStride, cut(packed), mode, filter);
      delete view.extensions;
    }
    view.buffer = 0;
    view.byteOffset = size;
    kept.push(part);
    size += pad(part.length);
  }
  json.buffers = [{ byteLength: size }];
  json.extensionsUsed = plain(json.extensionsUsed);
  json.extensionsRequired = plain(json.extensionsRequired);
  return { model: pack(json, kept, size), images };
}
