// Binary min-heap of (float32 key, int32 value) pairs on typed arrays: no allocation once grown.
import { grownCapacity } from './math.ts';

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

class Heap implements MinHeap {
  size = 0;
  topKey = 0;
  private K: Float32Array;
  private V: Int32Array;
  constructor(capacity: number) {
    this.K = new Float32Array(capacity);
    this.V = new Int32Array(capacity);
  }
  push(key: number, value: number): void {
    if (this.size >= this.K.length) this.grow();
    const { K, V } = this;
    let i = this.size++;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (K[p] <= key) break;
      K[i] = K[p];
      V[i] = V[p];
      i = p;
    }
    K[i] = key;
    V[i] = value;
  }
  pop(): number {
    const { K, V } = this;
    const top = V[0];
    this.topKey = K[0];
    const last = --this.size;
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
  }
  clear(): void {
    this.size = 0;
  }
  private grow(): void {
    const cap = grownCapacity(this.K.length);
    const k = new Float32Array(cap);
    const v = new Int32Array(cap);
    k.set(this.K);
    v.set(this.V);
    this.K = k;
    this.V = v;
  }
}

/** Keys are stored as float32, so equal-looking keys order the same on every run and platform. */
export function createMinHeap(capacity = 64): MinHeap {
  return new Heap(capacity);
}
