// Structure-of-arrays entity store with a free list: dense TypedArray columns, integer ids, growable.
import { grownCapacity } from './math.ts';

type Typed = Float32Array | Float64Array | Int32Array | Uint32Array | Int16Array | Uint16Array | Int8Array | Uint8Array;
export type TypedCtor = { new (n: number): Typed; BYTES_PER_ELEMENT: number };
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
  /** Copy of the used slots and the free list: plain data for structuredClone / IndexedDB. */
  save(): SoASave<S>;
  /** Back to a saved state; later allocs hand out the same slots in the same order as the original would. */
  load(s: SoASave<S>): void;
}

export interface SoASave<S extends Schema> {
  cols: Columns<S>;
  alive: Uint8Array;
  free: Int32Array;
  count: number;
}

class Store<S extends Schema> implements SoA<S> {
  cols = {} as Columns<S>;
  alive: Uint8Array;
  count = 0;
  end = 0;
  capacity: number;
  private freeList: Int32Array;
  private nFree = 0;

  private readonly schema: S;

  constructor(schema: S, capacity: number) {
    this.schema = schema;
    this.capacity = capacity;
    for (const k in schema) this.cols[k] = new schema[k](capacity) as InstanceType<S[typeof k]>;
    this.alive = new Uint8Array(capacity);
    this.freeList = new Int32Array(capacity);
  }

  alloc(): number {
    let i: number;
    if (this.nFree > 0) i = this.freeList[--this.nFree];
    else {
      if (this.end === this.capacity) this.grow();
      i = this.end++;
    }
    const cols = this.cols;
    for (const k in cols) cols[k][i] = 0;
    this.alive[i] = 1;
    this.count++;
    return i;
  }

  free(i: number): void {
    if (!this.alive[i]) return;
    this.alive[i] = 0;
    this.freeList[this.nFree++] = i;
    this.count--;
  }

  clear(): void {
    this.alive.fill(0);
    this.nFree = 0;
    this.end = 0;
    this.count = 0;
  }

  save(): SoASave<S> {
    const cols = {} as Columns<S>;
    for (const k in this.cols) cols[k] = this.cols[k].slice(0, this.end) as InstanceType<S[typeof k]>;
    const free = this.freeList.slice(0, this.nFree);
    return { cols, alive: this.alive.slice(0, this.end), free, count: this.count };
  }

  load(s: SoASave<S>): void {
    const end = s.alive.length;
    while (this.capacity < end) this.grow();
    for (const k in this.cols) this.cols[k].set(s.cols[k] as never);
    this.alive.fill(0);
    this.alive.set(s.alive);
    this.freeList.set(s.free);
    this.nFree = s.free.length;
    this.end = end;
    this.count = s.count;
  }

  private grow(): void {
    this.capacity = grownCapacity(this.capacity);
    const cap = this.capacity;
    const next = {} as Columns<S>;
    for (const k in this.schema) {
      const a = new this.schema[k](cap) as InstanceType<S[typeof k]>;
      a.set(this.cols[k] as never);
      next[k] = a;
    }
    this.cols = next;
    const al = new Uint8Array(cap);
    al.set(this.alive);
    this.alive = al;
    const fl = new Int32Array(cap);
    fl.set(this.freeList);
    this.freeList = fl;
  }
}

export function createSoA<S extends Schema>(schema: S, capacity = 64): SoA<S> {
  return new Store(schema, capacity);
}
