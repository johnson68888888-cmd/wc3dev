// glintDrops: only on-screen drops emit, the per-tick cap holds, and a call allocates nothing per drop.
import { describe, expect, it, vi } from 'vitest';
import { NIGHT_LOOK } from '../data/weather.ts';
import { glintDrops } from './glint.ts';

vi.mock('../render/in-view.ts', () => ({ inView: (x: number, _z: number, r: number) => x >= -r && x <= 100 + r }));

const R = NIGHT_LOOK.glint.seenR;
const CAP = NIGHT_LOOK.glint.cap;
const drops = Array.from({ length: 200 }, (_, i) => ({ x: i < 10 ? 50 : 1000 + i, z: 0, gear: { q: i % 2 } }));
let calls = 0;
const emit = (): void => {
  calls++;
};

describe('glintDrops', () => {
  it('emits once per on-screen drop only', () => {
    calls = 0;
    expect(glintDrops(drops, R, emit, 100)).toBe(10);
    expect(calls).toBe(10);
  });

  it('skips drops the loot filter hides', () => {
    calls = 0;
    expect(glintDrops(drops, R, emit, 100, (q) => q >= 1)).toBe(5);
    expect(calls).toBe(5);
  });

  it('respects the cap', () => {
    calls = 0;
    expect(glintDrops(drops, R, emit, 4)).toBe(4);
    expect(calls).toBe(4);
  });

  it('data cap and radius are positive', () => {
    expect(CAP).toBeGreaterThan(0);
    expect(R).toBeGreaterThan(0);
  });

  it('allocates under 4 KB over 10k calls', () => {
    for (let i = 0; i < 5000; i++) glintDrops(drops, R, emit, CAP);
    // heap readings jitter by a few KB: a real per-call allocation shows in every round, so take the smallest
    let least = Number.POSITIVE_INFINITY;
    for (let r = 0; r < 8; r++) {
      globalThis.gc?.();
      const before = process.memoryUsage().heapUsed;
      for (let i = 0; i < 10000; i++) glintDrops(drops, R, emit, CAP);
      least = Math.min(least, process.memoryUsage().heapUsed - before);
    }
    expect(least).toBeLessThan(4096);
  });
});
