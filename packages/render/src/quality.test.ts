// Adaptive quality: steps down when slow, back up after sustained headroom, does not flap.
import { describe, expect, it } from 'vitest';
import { autoPixelRatio, createQuality, pixelLevels } from './quality.ts';

const feed = (q: ReturnType<typeof createQuality>, ms: number, frames: number): number => {
  let changes = 0;
  for (let i = 0; i < frames; i++) if (q.sample(ms)) changes++;
  return changes;
};

describe('quality', () => {
  it('builds a ladder from the device ratio', () => {
    expect(pixelLevels(3)).toEqual([2, 1.5, 1.25, 1, 0.85, 0.7, 0.6]);
    expect(pixelLevels(1)).toEqual([1, 0.85, 0.7, 0.6]);
  });

  it('steps down once per slow window and stops at the cheapest level', () => {
    const q = createQuality({ levels: [2, 1, 0.5], targetMs: 16.7, window: 10 });
    expect(feed(q, 30, 10)).toBe(1);
    expect(q.value).toBe(1);
    feed(q, 30, 100);
    expect(q.value).toBe(0.5);
  });

  it('ignores a few spikes (median, not mean)', () => {
    const q = createQuality({ levels: [2, 1], targetMs: 16.7, window: 10 });
    for (let i = 0; i < 10; i++) q.sample(i < 3 ? 100 : 16);
    expect(q.level).toBe(0);
  });

  it('steps back up after sustained headroom, but not straight back into a level that was too slow', () => {
    const q = createQuality({ levels: [2, 1, 0.5], targetMs: 16.7, window: 10, upAfter: 2 });
    feed(q, 30, 20);
    expect(q.value).toBe(0.5);
    feed(q, 8, 20);
    expect(q.value).toBe(0.5);
    feed(q, 8, 200);
    expect(q.value).toBe(2);
  });
});

describe('quality probing', () => {
  it('counts frames at the refresh rate as calm (vsync caps the interval)', () => {
    const q = createQuality({ levels: [2, 1], targetMs: 16.7, window: 10, upAfter: 2 });
    feed(q, 30, 10);
    expect(q.level).toBe(1);
    feed(q, 16.7, 10 * 2 * 4 + 20);
    expect(q.level).toBe(0);
  });

  it('bans a level that fails again for twice as long', () => {
    const q = createQuality({ levels: [2, 1], targetMs: 16.7, window: 10, upAfter: 1 });
    feed(q, 30, 10);
    const upAfter = (): number => {
      let w = 0;
      while (q.level === 1 && w < 100) {
        feed(q, 16.7, 10);
        w++;
      }
      return w;
    };
    const first = upAfter();
    feed(q, 30, 10);
    expect(upAfter()).toBeGreaterThan(first * 1.5);
  });

  it('drives the renderer pixel ratio', () => {
    const set: number[] = [];
    const a = autoPixelRatio({ setPixelRatio: (r) => set.push(r) }, { levels: [1.5, 1], window: 5 });
    for (let i = 0; i < 5; i++) a.frame(40);
    expect(set).toEqual([1.5, 1]);
  });
});
