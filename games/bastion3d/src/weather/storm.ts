// Lightning schedule while it rains (view only, data/weather.ts STORM): seeded gaps between strikes, a random distance
// each.
import { type Rng, rngStream } from '@wc3dev/core';
import { STORM } from '../data/weather.ts';

/** Strikes `gap` s apart from the seed's own random stream (the sim never sees it). */
export class Storm {
  private readonly rnd: Rng;
  private wait: number;
  /** Distance of the last strike, m. */
  dist = 0;
  /** Flash strength 0..1 of the last strike (1 nearest). */
  power = 0;

  constructor(seed: number) {
    this.rnd = rngStream(seed, 'storm');
    this.wait = this.gap();
  }

  private gap(): number {
    return STORM.gap[0] + (STORM.gap[1] - STORM.gap[0]) * this.rnd();
  }

  /** Advances `dt` s; true when a strike happens now (`dist` / `power` describe it). */
  step(dt: number): boolean {
    this.wait -= dt;
    if (this.wait > 0) return false;
    this.wait += this.gap();
    const f = this.rnd();
    this.dist = STORM.dist[0] + (STORM.dist[1] - STORM.dist[0]) * f;
    this.power = 1 - (1 - STORM.far) * f;
    return true;
  }
}
