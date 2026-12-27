// A grid of discs for a sequential movement pass. The caller supplies both the contact rules
// (radius, sharing and allowed query range) and the terrain-corrected position after each move.
import { K } from './binding.ts';

export class SpacingGrid {
  private readonly key: number;
  private readonly cap: number;
  private buf: ArrayBuffer | null = null;
  private discs = new Float64Array(0);
  private answer = this.discs;

  constructor(width: number, cell: number, cap: number, shares: Float64Array) {
    const groups = Math.sqrt(shares.length);
    if (![width, cap, groups].every((n) => Number.isInteger(n) && n > 0) || !(cell > 0))
      throw new RangeError('Invalid spacing grid');
    this.cap = cap;
    this.key = K.spacing_new(width, cell, cap, groups);
    new Float64Array(K.memory.buffer, K.spacing_buffer(this.key, 1), shares.length).set(shares);
  }

  private refresh(): void {
    const buf = K.memory.buffer;
    if (this.buf === buf) return;
    this.buf = buf;
    this.discs = new Float64Array(buf, K.spacing_buffer(this.key, 0), this.cap * 4);
    this.answer = new Float64Array(buf, K.spacing_buffer(this.key, 2), 2);
  }

  /** Fill x, z, radius (negative hides a body), class (row in the square share table) for each slot before index(). */
  get rows(): Float64Array {
    this.refresh();
    return this.discs;
  }
  index(n: number): void {
    if (n < 0 || n > this.cap || !Number.isInteger(n)) throw new RangeError('Invalid disc count');
    K.spacing_index(this.key, n);
  }

  /** Replace a slot immediately. No allocations or re-sorting of other cells. */
  move(slot: number, x: number, z: number, radius: number, group: number): void {
    K.spacing_move(this.key, slot, x, z, radius, group);
  }

  /** Push from overlaps in ascending slot order at squared distances in (minSq, range²).
   *  The returned x, z vector is overwritten by the next call. */
  push(slot: number, x: number, z: number, radius: number, group: number, range: number, minSq: number): Float64Array {
    this.refresh();
    K.spacing_push(this.key, slot, x, z, radius, group, range, minSq);
    return this.answer;
  }

  free(): void {
    K.spacing_free(this.key);
  }
}
