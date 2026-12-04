// Per-step event queue as numeric columns (no allocation per event): sim emits, presentation drains.

export interface Events {
  /** Number of queued events. */
  readonly n: number;
  readonly kind: Uint16Array;
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly z: Float32Array;
  /** Free value (damage, amount, level...). */
  readonly v: Float32Array;
  /** Entity id (or -1). */
  readonly id: Int32Array;
  emit(kind: number, x?: number, y?: number, z?: number, v?: number, id?: number): void;
  clear(): void;
}

export function createEvents(capacity = 256): Events {
  let cap = capacity;
  let n = 0;
  const cols = {
    kind: new Uint16Array(cap),
    x: new Float32Array(cap),
    y: new Float32Array(cap),
    z: new Float32Array(cap),
    v: new Float32Array(cap),
    id: new Int32Array(cap),
  };
  function grow(): void {
    cap *= 2;
    for (const k of Object.keys(cols) as (keyof typeof cols)[]) {
      const next = new (cols[k].constructor as new (n: number) => (typeof cols)[typeof k])(cap);
      next.set(cols[k] as never);
      (cols as Record<string, unknown>)[k] = next;
    }
  }
  return {
    get n() {
      return n;
    },
    get kind() {
      return cols.kind;
    },
    get x() {
      return cols.x;
    },
    get y() {
      return cols.y;
    },
    get z() {
      return cols.z;
    },
    get v() {
      return cols.v;
    },
    get id() {
      return cols.id;
    },
    emit(kind, x = 0, y = 0, z = 0, v = 0, id = -1) {
      if (n === cap) grow();
      cols.kind[n] = kind;
      cols.x[n] = x;
      cols.y[n] = y;
      cols.z[n] = z;
      cols.v[n] = v;
      cols.id[n] = id;
      n++;
    },
    clear() {
      n = 0;
    },
  };
}
