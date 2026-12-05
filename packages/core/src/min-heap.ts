// Binary min-heap of (float32 key, int32 value) pairs on typed arrays: no allocation once grown.

export interface MinHeap {
  /** Number of entries. */
  readonly size: number;
  /** Key of the entry the last pop() returned. */
  readonly topKey: number;
  push(key: number, value: number): void;
  /** Removes and returns the value with the smallest key; call only when size > 0. */
  pop(): number;
  clear(): void;
}

/** Keys are stored as float32, so equal-looking keys order the same on every run and platform. */
export function createMinHeap(capacity = 64): MinHeap {
  let K = new Float32Array(capacity);
  let V = new Int32Array(capacity);
  let n = 0;
  let topKey = 0;
  function grow(): void {
    const k = new Float32Array(K.length * 2);
    const v = new Int32Array(K.length * 2);
    k.set(K);
    v.set(V);
    K = k;
    V = v;
  }
  return {
    get size() {
      return n;
    },
    get topKey() {
      return topKey;
    },
    push(key, value) {
      if (n >= K.length) grow();
      let i = n++;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (K[p] <= key) break;
        K[i] = K[p];
        V[i] = V[p];
        i = p;
      }
      K[i] = key;
      V[i] = value;
    },
    pop() {
      const top = V[0];
      topKey = K[0];
      const last = --n;
      if (last === 0) return top;
      const key = K[last];
      const val = V[last];
      let i = 0;
      while (true) {
        let c = 2 * i + 1;
        if (c >= last) break;
        if (c + 1 < last && K[c + 1] < K[c]) c++;
        if (K[c] >= key) break;
        K[i] = K[c];
        V[i] = V[c];
        i = c;
      }
      K[i] = key;
      V[i] = val;
      return top;
    },
    clear() {
      n = 0;
    },
  };
}
