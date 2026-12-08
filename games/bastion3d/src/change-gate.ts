// Change gate for per-frame work: fill `key`, then `changed()` says whether it differs from the previous call's key.

export interface Gate {
  readonly key: Float64Array;
  /** True on the first call and whenever any key element differs from the last call; remembers the key. */
  changed(): boolean;
}

export function createGate(n: number): Gate {
  const key = new Float64Array(n);
  const last = new Float64Array(n);
  let keyed = false;
  return {
    key,
    changed(): boolean {
      let same = keyed;
      for (let i = 0; same && i < n; i++) same = key[i] === last[i];
      if (same) return false;
      last.set(key);
      keyed = true;
      return true;
    },
  };
}
