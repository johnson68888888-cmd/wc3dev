// Shake: offset scales with the amplitude, which decays to rest; add keeps the larger amplitude.
import { describe, expect, it, vi } from 'vitest';
import { createShake } from './shake.ts';

const calls = vi.hoisted(() => ({ n: 0 }));
vi.mock('./noise.ts', async (orig) => {
  const m = await orig<typeof import('./noise.ts')>();
  const noise3 = (...a: Parameters<typeof m.noise3>): number => {
    calls.n++;
    return m.noise3(...a);
  };
  return { ...m, noise3 };
});

describe('createShake', () => {
  it('moves while shaking, decays to rest, keeps the larger amplitude', () => {
    const s = createShake(5, 20, 0.5);
    s.step(0.1, 0.37);
    expect(Math.hypot(...s.off)).toBe(0);
    s.add(1);
    s.add(0.2);
    s.step(0, 0.37);
    const big = Math.hypot(...s.off);
    expect(big).toBeGreaterThan(0);
    expect(big).toBeLessThanOrEqual(0.5 * Math.sqrt(3));
    for (let i = 0; i < 40; i++) s.step(0.1, 0.37 + i * 0.1);
    expect(Math.hypot(...s.off)).toBe(0);
  });

  it('makes no noise calls and is inactive once decayed below the threshold', () => {
    const s = createShake(5, 20, 0.5);
    s.add(1);
    calls.n = 0;
    s.step(0, 0.5);
    expect(s.active).toBe(true);
    expect(calls.n).toBe(3);
    for (let i = 0; i < 40; i++) s.step(0.1, 1 + i * 0.1);
    calls.n = 0;
    s.step(0.1, 9);
    expect(calls.n).toBe(0);
    expect(s.active).toBe(false);
    expect([...s.off]).toEqual([0, 0, 0]);
  });
});
