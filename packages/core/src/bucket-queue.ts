// Monotone bucket queue (Dial's algorithm): O(1) push / pop by whole-number key, for Dijkstra with step costs ≥ 1.
import { grownCapacity } from './math.ts';
import type { MinHeap } from './min-heap.ts';

/**
 * Pops entries bucket by bucket in order of floor(key); within a bucket the order is unspecified. Monotone: every
 * push must have floor(key) ≥ floor of the last popped key. Exact for Dijkstra when each step costs at least 1.
 */
class Buckets implements MinHeap {
  size = 0;
  topKey = 0;
  // bucket floor(key) lives in slot floor(key) & mask; the span grows when a key lands a full ring ahead
  private head: Int32Array;
  private mask: number;
  private cur = 0;
  private count = 0;
  private K: Float32Array;
  private V: Int32Array;
  private link: Int32Array;
  constructor(capacity: number, span: number) {
    this.head = new Int32Array(ringSize(span)).fill(-1);
    this.mask = this.head.length - 1;
    this.K = new Float32Array(capacity);
    this.V = new Int32Array(capacity);
    this.link = new Int32Array(capacity);
  }
  push(key: number, value: number): void {
    const b = Math.floor(key);
    if (this.size === 0) this.cur = b;
    if (b - this.cur > this.mask) this.widen(b - this.cur);
    if (this.count >= this.K.length) this.grow();
    const e = this.count++;
    const s = b & this.mask;
    this.K[e] = key;
    this.V[e] = value;
    this.link[e] = this.head[s];
    this.head[s] = e;
    this.size++;
  }
  pop(): number {
    const { head, mask } = this;
    while (head[this.cur & mask] < 0) this.cur++;
    const s = this.cur & mask;
    const e = head[s];
    head[s] = this.link[e];
    this.size--;
    this.topKey = this.K[e];
    return this.V[e];
  }
  clear(): void {
    if (this.size) this.head.fill(-1);
    this.size = 0;
    this.count = 0;
  }
  /** Re-files every pending entry into a ring that spans `span` buckets. */
  private widen(span: number): void {
    const old = this.head;
    this.head = new Int32Array(ringSize(span * 2)).fill(-1);
    this.mask = this.head.length - 1;
    for (let e0 of old) {
      while (e0 >= 0) {
        const e = e0;
        e0 = this.link[e];
        const s = Math.floor(this.K[e]) & this.mask;
        this.link[e] = this.head[s];
        this.head[s] = e;
      }
    }
  }
  private grow(): void {
    const cap = grownCapacity(this.K.length);
    const k = new Float32Array(cap);
    const v = new Int32Array(cap);
    const l = new Int32Array(cap);
    k.set(this.K);
    v.set(this.V);
    l.set(this.link);
    this.K = k;
    this.V = v;
    this.link = l;
  }
}

/** Smallest power of two above span: whole-number keys up to span apart never share a slot. */
const ringSize = (span: number): number => 2 ** Math.ceil(Math.log2(Math.max(2, span + 1)));

/** A MinHeap whose pops are ordered by floor(key) only; `span` sizes the ring for the largest step cost. */
export function createBucketQueue(capacity = 64, span = 64): MinHeap {
  return new Buckets(capacity, span);
}
