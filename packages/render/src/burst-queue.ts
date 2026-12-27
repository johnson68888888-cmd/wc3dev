// Once a pool fills, only its last n emissions can survive until upload. Record origins
// instead of scattering particles that a later volley will overwrite in the same frame.
import { skipRandom } from '@wc3dev/core';
import { fxRandom } from './fx-random.ts';
import { type BurstShape, burst, type Points } from './particles.ts';

const FIELDS = 8;
// Direction, speed, spread, rise, upward velocity, life, initial size in burst().
const DRAWS = 7;

export class BurstQueue {
  private readonly fields: Float64Array;
  private readonly shapes: BurstShape[];
  private write = 0;
  count = 0;

  constructor(capacity: number) {
    this.fields = new Float64Array(capacity * FIELDS);
    this.shapes = new Array<BurstShape>(capacity);
  }

  add(x: number, y: number, z: number, n: number, shape: BurstShape, spd: number, size: number, life: number): void {
    if (!(n > 0)) return;
    const count = Math.ceil(n);
    const v = this.fields;
    const i = this.write * FIELDS;
    v[i] = x;
    v[i + 1] = y;
    v[i + 2] = z;
    v[i + 3] = count;
    v[i + 4] = spd;
    v[i + 5] = size;
    v[i + 6] = life;
    v[i + 7] = fxRandom.state;
    this.shapes[this.write] = shape;
    if (++this.write === this.shapes.length) this.write = 0;
    this.count += count;
    skipRandom(fxRandom, DRAWS * count);
  }

  flush(ps: Points): void {
    const v = this.fields;
    const seed = fxRandom.state;
    const end = (ps.cur + this.count) % ps.n;
    let left = Math.min(ps.n, this.count);
    let cursor = end;
    let k = this.write;
    this.count = 0;
    ps.pending = undefined;
    // Walk backward, restoring both ring slot and random stream for each surviving suffix.
    while (left > 0) {
      if (--k < 0) k = ps.n - 1;
      const i = k * FIELDS;
      const n = v[i + 3];
      const keep = Math.min(left, n);
      cursor = (cursor + ps.n - keep) % ps.n;
      ps.cur = cursor;
      fxRandom.state = v[i + 7];
      if (n > keep) skipRandom(fxRandom, DRAWS * (n - keep));
      burst(ps, v[i], v[i + 1], v[i + 2], keep, this.shapes[k], v[i + 4], v[i + 5], v[i + 6]);
      left -= keep;
    }
    ps.pending = this;
    ps.cur = end;
    fxRandom.state = seed;
  }
}
