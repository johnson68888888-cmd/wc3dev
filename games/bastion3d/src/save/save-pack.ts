// Compact binary packer for Save / SaveMeta over Tauri Rust IPC. Keep shared hit sets, move records, typed
// arrays and exact numbers. The order of objects written by JSON.stringify defines their reference numbers.

type TypedArray =
  Int8Array | Uint8Array | Int16Array | Uint16Array | Int32Array | Uint32Array | Float32Array | Float64Array;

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

const align = (n: number, a: number): number => Math.ceil(n / a) * a;

/** JSON signs matter: a tower facing due north can have -0 yaw. Its bits feed the replay digest. */
function plain(v: unknown): unknown {
  // A temporarily empty mark must retain its position when a hunter acquires its next target.
  if (v === undefined) return { __empty: true };
  if (typeof v === 'number') {
    if (Object.is(v, -0)) return { __nf: 2 };
    if (!Number.isFinite(v)) return { __nf: Number.isNaN(v) ? 0 : v > 0 ? 1 : -1 };
    return v;
  }
  if (v instanceof Map) return { __map: [...v] };
  return v instanceof Set ? { __set: [...v] } : v;
}
/** Packs any JSON + TypedArray object into `[MAGIC, jsonLen, jsonBytes, pad8, ...alignedBlobs]`. */
export function packBinary(value: unknown): Uint8Array {
  const blobs: BlobRef[] = [];
  const seen = new Map<object, number>();
  let cursor = 0;
  const json = JSON.stringify(value, (_k, v: unknown) => {
    if (typeof v !== 'object' || !v) return plain(v);
    const earlier = seen.get(v);
    if (earlier !== undefined) return { __ref: earlier };
    seen.set(v, seen.size);
    const tag = taTag(v);
    if (tag < 0) return plain(v);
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

const natural = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

function specialNumber(f: unknown): number {
  if (f === 2) return -0;
  return f === 1 ? Number.POSITIVE_INFINITY : f === -1 ? Number.NEGATIVE_INFINITY : Number.NaN;
}

function view(rec: Record<string, unknown>, bytes: Uint8Array, blobBase: number): TypedArray {
  const { __ta: tag, o, n } = rec;
  if (!natural(tag) || !natural(o) || !natural(n)) throw new RangeError();
  const Ctor = CTORS[tag];
  if (!Ctor || o % Ctor.BYTES_PER_ELEMENT || n * Ctor.BYTES_PER_ELEMENT > bytes.byteLength - blobBase - o)
    throw new RangeError();
  const start = blobBase + o;
  const data = new Uint8Array(bytes.buffer, bytes.byteOffset + start, n * Ctor.BYTES_PER_ELEMENT).slice();
  return new Ctor(data.buffer);
}

/** Resolve in the same preorder as the writer. Only an earlier, complete object is a valid reference.
 * A primitive wrapper is a primitive on the way in and does not consume an object number. */
function revive(json: string, bytes: Uint8Array, blobBase: number): unknown {
  const seen: unknown[] = [];
  function read(v: unknown): unknown {
    if (typeof v !== 'object' || !v) return v;
    const rec = v as Record<string, unknown>;
    if (rec.__empty === true) return undefined;
    if ('__nf' in rec) return specialNumber(rec.__nf);
    if ('__ref' in rec) {
      if (!natural(rec.__ref) || seen[rec.__ref] === undefined) throw new RangeError();
      return seen[rec.__ref];
    }
    const id = seen.push(undefined) - 1;
    const result = '__ta' in rec ? view(rec, bytes, blobBase) : fields(rec);
    seen[id] = result;
    return result;
  }
  function fields(rec: Record<string, unknown>): object {
    if (Array.isArray(rec)) {
      for (let i = 0; i < rec.length; i++) rec[i] = read(rec[i]);
      return rec;
    }
    for (const k of Object.keys(rec)) rec[k] = read(rec[k]);
    if (Array.isArray(rec.__map)) return new Map(rec.__map as [unknown, unknown][]);
    if (Array.isArray(rec.__set)) return new Set(rec.__set);
    return rec;
  }
  return read(JSON.parse(json));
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
  try {
    return revive(json, bytes, blobBase) as T;
  } catch {
    return undefined;
  }
}
