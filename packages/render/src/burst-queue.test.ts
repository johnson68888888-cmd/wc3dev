// Full and batched pools must show identical particles and leave the same random stream.
import * as THREE from 'three/webgpu';
import { expect, it } from 'vitest';
import { fxRandom } from './fx-random.ts';
import { burst, emit, jet, type Points } from './particles.ts';
import { pointPools } from './pools.ts';

const shape = { speed: [1, 4], up: [-2, 4], life: [0.1, 1], size: [2, 3], spread: 0.7, rise: 0.5 } as const;
const other = { ...shape, size: [0.05, 0.1], up: [0, 0], jitter: 0.3 } as const;
function make(batch: boolean) {
  return pointPools({
    sparks: { batch, n: 11, blending: THREE.AdditiveBlending, color: [1, 0, 0], motion: { drag: 2, grav: 1 } },
  });
}

function state({ cur, live, xyzs, alpha, vel, life, max, s0 }: Points) {
  return { cur, live, xyzs, alpha, vel, life, max, s0, random: fxRandom.state };
}

function volley(ps: Points, start: number, end: number) {
  for (let i = start; i < end; i++) {
    burst(ps, i, i + 1, fxRandom(), (i % 13) * 0.77, i % 2 ? shape : other, i + 0.1, 0.8, 0.9);
    if (i === 18) emit(ps, 3, 4, 5, 1, 2, 3, 5, 2);
    if (i === 31) jet(ps, 5, 4, 3, 1, 0, 0, 2, other);
  }
}

it('skips only overwritten particles, preserving rings and interleaved random draws', () => {
  const a = make(false);
  const b = make(true);
  const old = fxRandom.state;
  try {
    for (const [lo, hi, n, dt] of [
      [0, 5, 0, 0.01],
      [5, 88, 0, 0.01],
      [88, 89, 29, 0.01],
      [90, 91, 2, 0.58],
      [91, 92, 0, 0.7],
      [92, 110, 7, 0.2],
    ]) {
      const seed = fxRandom.state;
      const run = (pool: typeof a) => {
        fxRandom.state = seed;
        const p = pool.pools.sparks;
        volley(p, lo, hi);
        burst(p, 1, 2, 3, n, other);
        pool.step(dt, 1);
        return state(p);
      };
      expect(run(b)).toEqual(run(a));
    }
  } finally {
    fxRandom.state = old;
  }
});

it('clears pending emissions when the scene resets', () => {
  const b = make(true);
  const ps = b.pools.sparks;
  volley(ps, 0, 39);
  expect(ps.pending?.count).toBeGreaterThan(ps.n);
  b.clear();
  b.step(0.1, 0);
  expect([ps.pending?.count, ps.live, ps.sprite.visible]).toEqual([0, 0, false]);
});
