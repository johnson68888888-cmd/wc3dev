// Compact binary packer for Save / SaveMeta over Tauri Rust IPC: preserves TypedArrays and non-finite numbers
// (Infinity / -Infinity / NaN) with 8-byte alignment and zero base64 / JSON-array bloat.

type TypedArray =
  | Int8Array
  | Uint8Array
  | Int16Array
  | Uint16Array
  | Int32Array
  | Uint32Array
  | Float32Array
  | Float64Array;

const CTORS = [
  Int8Array,
  Uint8Array,
  Int16Array,
  Uint16Array,
  Int32Array,
  Uint32Array,
  Float32Array,
  Float64Array,
] as const;

const MAGIC = 0x53443342; // 'B3DS' little-endian
const encoder = new TextEncoder();
const decoder = new TextDecoder();

interface BlobRef {
  ta: TypedArray;
  off: number;
}

function taTag(v: unknown): number {
  if (!ArrayBuffer.isView(v) || v instanceof DataView) return -1;
  for (let i = 0; i < CTORS.length; i++) if (v instanceof CTORS[i]) return i;
  return -1;
}

const align = (n: number, a: number): number => (n + a - 1) & ~(a - 1);

/** Packs any JSON + TypedArray object into `[MAGIC, jsonLen, jsonBytes, pad8, ...alignedBlobs]`. */
export function packBinary(value: unknown): Uint8Array {
  const blobs: BlobRef[] = [];
  let cursor = 0;
  const json = JSON.stringify(value, (_k, v: unknown) => {
    if (typeof v === 'number' && !Number.isFinite(v)) {
      return { __nf: Number.isNaN(v) ? 0 : v > 0 ? 1 : -1 };
    }
    const tag = taTag(v);
    if (tag < 0) return v;
    const ta = v as TypedArray;
    const off = align(cursor, ta.BYTES_PER_ELEMENT);
    cursor = off + ta.byteLength;
    blobs.push({ ta, off });
    return { __ta: tag, o: off, n: ta.length };
  });
  const jsonBytes = encoder.encode(json);
  const blobBase = align(8 + jsonBytes.length, 8);
  const out = new Uint8Array(blobBase + cursor);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, MAGIC, true);
  dv.setUint32(4, jsonBytes.length, true);
  out.set(jsonBytes, 8);
  for (let i = 0; i < blobs.length; i++) {
    const { ta, off } = blobs[i] as BlobRef;
    out.set(new Uint8Array(ta.buffer, ta.byteOffset, ta.byteLength), blobBase + off);
  }
  return out;
}

function reviveSpecial(rec: Record<string, unknown>, bytes: Uint8Array, blobBase: number): unknown {
  if ('__nf' in rec) {
    const f = rec.__nf;
    return f === 1 ? Number.POSITIVE_INFINITY : f === -1 ? Number.NEGATIVE_INFINITY : Number.NaN;
  }
  if ('__ta' in rec) {
    const Ctor = CTORS[rec.__ta as number];
    if (!Ctor) return rec;
    const start = bytes.byteOffset + blobBase + (rec.o as number);
    return new Ctor(bytes.buffer as ArrayBuffer, start, rec.n as number).slice();
  }
  return rec;
}

/** Unpacks a buffer produced by `packBinary`, returning undefined if truncated or corrupt. */
export function unpackBinary<T>(bytes: Uint8Array): T | undefined {
  if (bytes.byteLength < 8) return undefined;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (dv.getUint32(0, true) !== MAGIC) return undefined;
  const jsonLen = dv.getUint32(4, true);
  const blobBase = align(8 + jsonLen, 8);
  if (blobBase > bytes.byteLength) return undefined;
  const json = decoder.decode(bytes.subarray(8, 8 + jsonLen));
  return JSON.parse(json, (_k, v: unknown) =>
    typeof v === 'object' && v !== null ? reviveSpecial(v as Record<string, unknown>, bytes, blobBase) : v,
  ) as T;
}
