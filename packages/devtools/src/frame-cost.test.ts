// frameCost: intervals between animation frames, warm-up frames dropped, last frame's stats; it never draws.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { frameCost } from './frame-cost.ts';

afterEach(() => vi.unstubAllGlobals());

/** requestAnimationFrame firing on the given timestamps, one per call. */
function frames(stamps: number[]): void {
  let k = 0;
  vi.stubGlobal('requestAnimationFrame', (cb: (t: number) => void) => void queueMicrotask(() => cb(stamps[k++] ?? 0)));
}

describe('frameCost', () => {
  it('averages the intervals after the warm-up frames', async () => {
    frames([0, 50, 100, 110, 130, 160]);
    const r = { info: { render: { drawCalls: 7, triangles: 9 } } };
    expect(await frameCost(r, 5, 2)).toEqual({ ms: 20, max: 30, tris: 9, calls: 7 });
  });
});
