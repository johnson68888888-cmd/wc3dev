// Per-step event queue as numeric columns (no allocation per event): sim emits, presentation drains.
import { grownCapacity } from './math.ts';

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
  clear(): void {
    this.n = 0;
  }
  private grow(): void {
    const cap = grownCapacity(this.kind.length);
    this.kind = grown(this.kind, new Uint16Array(cap));
    this.x = grown(this.x, new Float32Array(cap));
    this.y = grown(this.y, new Float32Array(cap));
    this.z = grown(this.z, new Float32Array(cap));
    this.v = grown(this.v, new Float32Array(cap));
    this.id = grown(this.id, new Int32Array(cap));
  }
}

function grown<T extends Uint16Array | Float32Array | Int32Array>(from: T, to: T): T {
  to.set(from);
  return to;
}

export function createEvents(capacity = 256): Events {
  return new Queue(capacity);
}
