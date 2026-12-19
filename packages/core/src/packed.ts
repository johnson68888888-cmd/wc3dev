// Packed structure-of-arrays: rows 0..n-1 are all live, removal moves the last row into the gap; fixed capacity.
import type { Typed } from './grow.ts';

type TypedCtor = { new (n: number): Typed; BYTES_PER_ELEMENT: number };

/** Column → TypedArray constructor, or [constructor, values per row] (e.g. an RGB tint is [Float32Array, 3]). */
export type PackedSchema = Record<string, TypedCtor | readonly [TypedCtor, number]>;
type Ctor<E> = E extends readonly [infer C, number] ? C : E;
export type PackedCols<S extends PackedSchema> = {
  readonly [K in keyof S]: Ctor<S[K]> extends TypedCtor ? InstanceType<Ctor<S[K]>> : never;
};

/** Columns are properties (`p.x[i]`) and never replaced, so hot loops may cache them. */
export type Packed<S extends PackedSchema> = PackedCols<S> & {
  /** Live rows: 0..n-1. */
  n: number;
  readonly cap: number;
  /** Index of a new last row (columns keep stale values: set every one), or -1 when full. */
  add(): number;
  /** Moves the last row into row i: the row that was last is now at i. */
  remove(i: number): void;
  clear(): void;
  /** Copy of the live rows: plain data for structuredClone / IndexedDB. */
  save(): PackedSave<S>;
  load(s: PackedSave<S>): void;
};

export interface PackedSave<S extends PackedSchema> {
  n: number;
  cols: { [K in keyof S]: PackedCols<S>[K] };
}

type Col = { name: string; arr: PackedCols<PackedSchema>[string]; w: number };

export function createPacked<S extends PackedSchema>(schema: S, cap: number): Packed<S> {
  const cols: Col[] = Object.entries(schema).map(([name, e]) => {
    const [C, w] = Array.isArray(e) ? (e as readonly [TypedCtor, number]) : [e as TypedCtor, 1];
    return { name, arr: new C(cap * w), w };
  });
  const p = {
    n: 0,
    cap,
    add: () => (p.n < cap ? p.n++ : -1),
    remove(i: number) {
      const j = --p.n;
      if (i === j) return;
      for (const { arr, w } of cols)
        if (w === 1) arr[i] = arr[j];
        else arr.copyWithin(i * w, j * w, j * w + w);
    },
    clear() {
      p.n = 0;
    },
    save: () => ({ n: p.n, cols: Object.fromEntries(cols.map((c) => [c.name, c.arr.slice(0, p.n * c.w)])) }),
    load(s: PackedSave<S>) {
      p.n = s.n;
      for (const c of cols) c.arr.set((s.cols as Record<string, ArrayLike<number>>)[c.name] ?? []);
    },
  };
  for (const c of cols) Object.defineProperty(p, c.name, { value: c.arr, enumerable: true });
  return p as unknown as Packed<S>;
}
