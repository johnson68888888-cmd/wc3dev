// Structure-of-arrays entity store with a free list: dense TypedArray columns, integer ids, growable.

type Typed = Float32Array | Float64Array | Int32Array | Uint32Array | Int16Array | Uint16Array | Int8Array | Uint8Array;
type TypedCtor = { new (n: number): Typed; BYTES_PER_ELEMENT: number };
export type Schema = Record<string, TypedCtor>;
export type Columns<S extends Schema> = { [K in keyof S]: InstanceType<S[K]> };

export interface SoA<S extends Schema> {
  /** Columns; replaced when the store grows, so re-read `cols` after `alloc`, don't cache across it. */
  readonly cols: Columns<S>;
  /** 1 where the slot is in use. */
  readonly alive: Uint8Array;
  /** Slots in use. */
  readonly count: number;
  /** Highest slot ever used + 1: iterate `for (i < end) if (alive[i])`. */
  readonly end: number;
  readonly capacity: number;
  /** New slot with every column zeroed. */
  alloc(): number;
  free(i: number): void;
  clear(): void;
}

export function createSoA<S extends Schema>(schema: S, capacity = 64): SoA<S> {
  let cap = capacity;
  let cols = {} as Columns<S>;
  for (const k in schema) cols[k] = new schema[k](cap) as InstanceType<S[typeof k]>;
  let alive = new Uint8Array(cap);
  let freeList = new Int32Array(cap);
  let nFree = 0;
  let end = 0;
  let count = 0;
  function grow(): void {
    cap *= 2;
    const next = {} as Columns<S>;
    for (const k in schema) {
      const a = new schema[k](cap) as InstanceType<S[typeof k]>;
      a.set(cols[k] as never);
      next[k] = a;
    }
    cols = next;
    const al = new Uint8Array(cap);
    al.set(alive);
    alive = al;
    const fl = new Int32Array(cap);
    fl.set(freeList);
    freeList = fl;
  }
  return {
    get cols() {
      return cols;
    },
    get alive() {
      return alive;
    },
    get count() {
      return count;
    },
    get end() {
      return end;
    },
    get capacity() {
      return cap;
    },
    alloc() {
      let i: number;
      if (nFree > 0) i = freeList[--nFree] as number;
      else {
        if (end === cap) grow();
        i = end++;
      }
      for (const k in cols) cols[k][i] = 0;
      alive[i] = 1;
      count++;
      return i;
    },
    free(i) {
      if (!alive[i]) return;
      alive[i] = 0;
      freeList[nFree++] = i;
      count--;
    },
    clear() {
      alive.fill(0);
      nFree = 0;
      end = 0;
      count = 0;
    },
  };
}
