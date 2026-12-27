// For large formations with many different destinations on one grid. Map setup may grow
// memory, but committing the mask and finding paths in bounded batches never do.
import { K } from './binding.ts';

export class MarchGrid {
  static readonly batch = 512;
  private readonly key: number;
  private readonly cells: number;
  private buf: ArrayBuffer | null = null;
  private freeCells = new Uint8Array(0);
  private pairs = new Int32Array(0);
  private results = this.pairs;

  readonly n: number;
  constructor(n: number) {
    this.n = n;
    if (!Number.isInteger(n) || n < 1 || n > 1024) throw new RangeError('Invalid march grid');
    this.cells = n * n;
    this.key = K.march_new(n);
  }

  private refresh(): void {
    const buf = K.memory.buffer;
    if (this.buf === buf) return;
    this.buf = buf;
    this.freeCells = new Uint8Array(buf, K.march_buffer(this.key, 0), this.cells);
    this.pairs = new Int32Array(buf, K.march_buffer(this.key, 1), 2 * MarchGrid.batch);
    this.results = new Int32Array(buf, K.march_buffer(this.key, 2), this.cells + MarchGrid.batch);
  }

  /** One byte per cell, nonzero where units can walk. Call commit after changing it. */
  get open(): Uint8Array {
    this.refresh();
    return this.freeCells;
  }
  /** With a radius, remove turns where the entire swept square fits between cell centres.
   * Optionally favour progress towards the goal (extra percent on the octile heuristic). */
  commit(radius = -1, bias = 0): void {
    if (radius !== -1 && !(radius >= 0 && radius < 0.5)) throw new RangeError('Invalid march radius');
    if (!Number.isInteger(bias) || bias < 0 || bias > 50) throw new RangeError('Invalid march bias');
    K.march_commit(this.key, radius, bias);
  }
  /** Pairs of start and goal indices. Resolve occupied or disconnected goals before submission. */
  get orders(): Int32Array {
    this.refresh();
    return this.pairs;
  }
  /** Number of completed searches. Resubmit any suffix if the packed result filled up. */
  run(count: number): number {
    if (!Number.isInteger(count) || count < 0 || count > MarchGrid.batch) throw new RangeError('Invalid march count');
    return K.march_run(this.key, count);
  }
  /** Per pair: number of turns (including the goal), then cell indices in reverse order, excluding
   * the start. A count of -1 means no route found or search budget exhausted. */
  get paths(): Int32Array {
    this.refresh();
    return this.results;
  }
  free(): void {
    K.march_free(this.key);
  }
}
