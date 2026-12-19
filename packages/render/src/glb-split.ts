// Cuts the images out of a GLB, so the page receives geometry only and the textures stay in the worker that read them.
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
interface Gltf {
  bufferViews?: View[];
  buffers?: { byteLength: number }[];
  images?: { bufferView: number }[];
}

export interface SplitGlb {
  /** The same GLB with its image views empty. */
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

export function splitGlb(bytes: ArrayBuffer): SplitGlb {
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
    // a meshopt view keeps its packed bytes in the extension; the outer one names an empty fallback buffer
    const packed = Object.values(view.extensions ?? {}).find((e) => e.byteLength !== undefined) ?? view;
    if (packed.buffer) continue;
    if (imageViews.has(i)) packed.byteLength = 0;
    const part = cut(packed);
    packed.byteOffset = size;
    kept.push(part);
    size += pad(part.length);
  }
  const main = json.buffers?.[0];
  if (main) main.byteLength = size;
  return { model: pack(json, kept, size), images };
}
