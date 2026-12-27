// Per-step event queue as numeric columns (no allocation per event): sim emits, presentation drains.
import { grownCapacity, resized } from './grow.ts';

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
  /** Set the live size before filling the columns from a batch. */
  resize(size: number): void;
  clear(): void;
}

class Queue implements Events {
  n = 0;
  kind: Uint16Array;
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  v: Float32Array;
  id: Int32Array;
  constructor(cap: number) {
    this.kind = new Uint16Array(cap);
    this.x = new Float32Array(cap);
    this.y = new Float32Array(cap);
    this.z = new Float32Array(cap);
    this.v = new Float32Array(cap);
    this.id = new Int32Array(cap);
  }
  emit(kind: number, x = 0, y = 0, z = 0, v = 0, id = -1): void {
    const i = this.n;
    if (i === this.kind.length) this.grow();
    this.kind[i] = kind;
    this.x[i] = x;
    this.y[i] = y;
    this.z[i] = z;
    this.v[i] = v;
    this.id[i] = id;
    this.n = i + 1;
  }
  resize(size: number): void {
    if (size > this.kind.length) this.grow(size);
    this.n = size;
  }
  clear(): void {
    this.n = 0;
  }
  private grow(minimum = 0): void {
    const cap = Math.max(minimum, grownCapacity(this.kind.length));
    this.kind = resized(this.kind, cap);
    this.x = resized(this.x, cap);
    this.y = resized(this.y, cap);
    this.z = resized(this.z, cap);
    this.v = resized(this.v, cap);
    this.id = resized(this.id, cap);
  }
}

export function createEvents(capacity = 256): Events {
  return new Queue(capacity);
}
