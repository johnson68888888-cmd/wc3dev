// Growing typed-array stores: the next capacity, and a copy of a column at that capacity.

export type Typed =
  | Float32Array
  | Float64Array
  | Int32Array
  | Uint32Array
  | Int16Array
  | Uint16Array
  | Int8Array
  | Uint8Array;

/** Next capacity of a growing store: doubles, and leaves 0 (a store created empty) too. */
export const grownCapacity = (cap: number): number => Math.max(4, cap * 2);

/** A copy of `a` with room for `cap` entries, of the same array type. */
export function resized<T extends Typed>(a: T, cap: number): T {
  const b = new (a.constructor as new (n: number) => T)(cap);
  b.set(a as never);
  return b;
}
