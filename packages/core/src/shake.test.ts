// Shake: offset scales with the amplitude, which decays to rest; add keeps the larger amplitude.
import { describe, expect, it } from 'vitest';
import { createShake } from './shake.ts';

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
});
