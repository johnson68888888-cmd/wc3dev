// Heat haze: the offset strength is a pure function of time, seed and flame size.
import { describe, expect, it, vi } from 'vitest';
import { HAZE } from './data/view.ts';

vi.mock('./render.ts', async () => {
  const T = await import('three/webgpu');
  return { scene: new T.Scene() };
});
vi.mock('./env.ts', () => ({ REDUCED: false }));
vi.mock('./night-view.ts', () => ({ nightLook: () => 0 }));
vi.mock('./uniforms.ts', async () => {
  const { uniform } = await import('three/tsl');
  return { GU: { uTime: uniform(0) } };
});

const { hazeOffset } = await import('./heat-haze.ts');

describe('hazeOffset', () => {
  it('is 0 at size 0', () => {
    for (let t = 0; t < 20; t += 0.37) expect(hazeOffset(t, 3.3, 0)).toBe(0);
  });

  it('stays within 0..HAZE.strength for any time, seed and size', () => {
    for (let i = 0; i < 2000; i++) {
      const v = hazeOffset(i * 0.173, (i % 97) * 0.9, (i % 13) * 0.4);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(HAZE.strength);
    }
  });

  it('is deterministic for the same (t, seed, size)', () => {
    expect(hazeOffset(4.2, 1.7, 1)).toBe(hazeOffset(4.2, 1.7, 1));
  });

  it('grows with size and varies over time', () => {
    expect(hazeOffset(2, 1, 0.5)).toBeLessThan(hazeOffset(2, 1, 1) + 1e-12);
    const seen = new Set<number>();
    for (let t = 0; t < 5; t += 0.5) seen.add(hazeOffset(t, 1, 1));
    expect(seen.size).toBeGreaterThan(1);
  });
});
