// A conservative mask for shots into dense groups. A caller still checks every surviving target.
import { K } from './binding.ts';

export class SightGrid {
  private readonly grid: number;
  private readonly field: number;
  private readonly edge: number;
  private readonly cap: number;
  /** Cells of width one, with the origin at the centre of the grid. */
  mask = new Uint8Array(0);
  /** Nonzero cells block walking unless they carry the requested pass in gates. */
  land = this.mask;
  gates = this.mask;
  /** Live positions, indexed by original body number. */
  x = new Float32Array(0);
  z = this.x;
  /** Surface radius by body number. A negative value excludes a body from nearest searches. */
  radius = new Float64Array(0);
  /** Candidate indices into the crowd's sorted list, in the order of a gather. */
  hits = new Uint32Array(0);

  constructor(grid: number, cap: number, edge: number) {
    if (!Number.isInteger(edge)) throw new RangeError('Invalid mask size');
    this.grid = grid;
    this.edge = edge;
    this.cap = cap;
    this.field = K.sight_new(edge, cap, grid);
  }

  refresh(buf: ArrayBuffer): void {
    const at = (which: number): number => K.sight_buffer(this.field, which);
    this.mask = new Uint8Array(buf, at(0), this.edge * this.edge);
    this.x = new Float32Array(buf, at(1), this.cap);
    this.z = new Float32Array(buf, at(2), this.cap);
    this.hits = new Uint32Array(buf, at(3), this.cap);
    this.radius = new Float64Array(buf, at(4), this.cap);
    this.land = new Uint8Array(buf, at(5), this.edge * this.edge);
    this.gates = new Uint8Array(buf, at(6), this.edge * this.edge);
  }

  /** Build a sparse occupancy map for this snapshot. Report later position changes through moved(). */
  track(): void {
    K.sight_track(this.field, this.grid);
  }

  moved(i: number): void {
    K.sight_moved(this.field, this.grid, i);
  }

  /** Publish a complete mask before a batch of cached scans. Changed cells invalidate only nearby shadows. */
  commit(): void {
    K.sight_commit(this.field);
  }

  /** Shots sample at near, near + step, ... strictly before the endpoint, ignoring its cell.
   * Use a power-of-two step with near an integer multiple. Cells a and b are always opaque. Shift
   * bounds all displacement since the last index. Returns -1 if more than limit candidates remain.
   * A non-negative slot allows reuse across calls. Commit after each change to the mask before using slots.
   * Pass tracked after track() to exclude dead bodies and reuse the bounds of undisturbed tiles.
   * With tracking, surface is a separate range to the outside of each body. */
  scan(
    x: number,
    z: number,
    range: number,
    shift: number,
    near: number,
    step: number,
    a: number,
    b: number,
    limit: number,
    slot = -1,
    tracked = false,
    surface = range,
  ): number {
    return K.sight_scan(this.field, this.grid, x, z, range, shift, near, step, a, b, limit, slot, +tracked, surface);
  }

  /** Nearest visible surface in the spatial snapshot, with a live range ceiling. Pass an upper bound
   * on body radius as wide. Ties follow gather order. Returns a body number, -1 if empty or -2 on invalid inputs.
   * Set tracked only between track() and the next grid build. Keep reporting moves and revivals via moved(). */
  nearest(
    x: number,
    z: number,
    range: number,
    live: number,
    wide: number,
    shift: number,
    near: number,
    step: number,
    a: number,
    b: number,
    slot = -1,
    tracked = false,
  ): number {
    return K.sight_nearest(this.field, this.grid, x, z, range, live, wide, shift, near, step, a, b, slot, +tracked);
  }

  /** Like nearest, accepting contact up to reach or a clear centre path with half-width clearance.
   * Each step tests all four corners, including the destination. A zero pass opens no gates.
   * Set tracked only after track(), with the same move notifications as nearest. */
  approach(
    x: number,
    z: number,
    range: number,
    wide: number,
    reach: number,
    probe: number,
    width: number,
    pass: number,
    tracked = false,
  ): number {
    return K.sight_approach(this.field, this.grid, x, z, range, wide, reach, probe, width, pass, +tracked);
  }

  free(): void {
    K.sight_free(this.field);
  }
}
