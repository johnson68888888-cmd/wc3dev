// Data tables keyed by id: every entry carries its own key, typed as that key, without writing it twice.

/** An entry of `T` plus its property name as `key`. */
export type Keyed<T extends Record<string, object>> = { readonly [K in keyof T & string]: T[K] & { readonly key: K } };

/**
 * A copy of `table` whose entries also hold `key` (their property name), in the same order. Lets a def interface
 * type `key` as the table's key union (`keyof typeof TABLE`), which a `key` field written inside the table can't.
 */
export function withKeys<T extends Record<string, object>>(table: T): Keyed<T> {
  const out: Record<string, object> = {};
  for (const [key, entry] of Object.entries(table)) out[key] = { ...entry, key };
  return out as Keyed<T>;
}
