// State hashing (FNV-1a over bytes) for replay and save/load tests: same state => same hash.

export interface Hasher {
  num(x: number): Hasher;
  str(s: string): Hasher;
  /** Hashes the raw bytes of a typed array (first `n` elements when given). */
  arr(a: ArrayBufferView & { length: number; BYTES_PER_ELEMENT: number }, n?: number): Hasher;
  /** 8 hex digits. */
  hex(): string;
}

export function createHasher(): Hasher {
  let h = 0x811c9dc5;
  const f64 = new Float64Array(1);
  const b64 = new Uint8Array(f64.buffer);
  const bytes = (u: Uint8Array): void => {
    for (let i = 0; i < u.length; i++) h = Math.imul(h ^ (u[i] as number), 0x01000193);
  };
  const self: Hasher = {
    num(x) {
      f64[0] = x;
      bytes(b64);
      return self;
    },
    str(s) {
      for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
      return self;
    },
    arr(a, n = a.length) {
      bytes(new Uint8Array(a.buffer, a.byteOffset, n * a.BYTES_PER_ELEMENT));
      return self;
    },
    hex() {
      return (h >>> 0).toString(16).padStart(8, '0');
    },
  };
  return self;
}
