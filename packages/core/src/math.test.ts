// Tests: math helpers and seeded rng.
import { describe, expect, it } from 'vitest';
import {
  angDiff,
  clamp,
  crossed,
  hypot,
  lerp,
  lerpAngle,
  rearm,
  rng,
  rngStream,
  simCos,
  simSin,
  smooth,
  TAU,
} from './math.ts';

describe('math', () => {
  it('simulation trig is independent of native sin/cos across all quadrants', () => {
    for (let k = -80; k <= 80; k++) {
      const a = k * 0.11;
      expect(simSin(a)).toBeCloseTo(Math.sin(a), 13);
      expect(simCos(a)).toBeCloseTo(Math.cos(a), 13);
    }
    expect(simCos(-0.5623911136222611)).toBe(0.8459825636125696);
  });
  it('clamp / lerp / smooth', () => {
    expect(clamp(5, 0, 1)).toBe(1);
    expect(clamp(-5, 0, 1)).toBe(0);
    expect(lerp(2, 4, 0.25)).toBe(2.5);
    expect(smooth(0, 1, 0.5)).toBe(0.5);
    expect(smooth(0, 1, 2)).toBe(1);
  });
  it('hypot matches Math.hypot to rounding', () => {
    expect(hypot(3, 4)).toBe(5);
    expect(hypot(-3, 0)).toBe(3);
    for (let k = 1; k < 100; k++) expect(hypot(k * 0.37, -k * 1.3)).toBeCloseTo(Math.hypot(k * 0.37, -k * 1.3), 12);
  });
  it('angDiff takes the short way round', () => {
    expect(angDiff(0.1, TAU - 0.1)).toBeCloseTo(-0.2);
    expect(angDiff(TAU - 0.1, 0.1)).toBeCloseTo(0.2);
    expect(lerpAngle(TAU - 0.1, 0.1, 0.5)).toBeCloseTo(TAU);
    expect(angDiff(0, Math.PI)).toBe(Math.PI);
    expect(angDiff(Math.PI, 0)).toBe(Math.PI);
    expect(angDiff(5 * TAU + 0.3, -3 * TAU - 0.4)).toBeCloseTo(-0.7, 9);
    for (let k = -50; k <= 50; k++) {
      const [a, b] = [k * 0.37, k * -1.91];
      expect(angDiff(a, b)).toBeCloseTo(Math.atan2(Math.sin(b - a), Math.cos(b - a)), 9);
    }
  });
  it('rng is seeded and keeps its pinned sequence', () => {
    const r = rng(42);
    expect([r(), r(), r()]).toEqual([0.6011037519201636, 0.44829055899754167, 0.8524657934904099]);
    const a = rng(7);
    const b = rng(7);
    for (let i = 0; i < 100; i++) expect(a()).toBe(b());
  });
});

it('rng state can be saved and restored; streams are independent', () => {
  const r = rng(5);
  r();
  const saved = r.state;
  const a = [r(), r()];
  r.state = saved;
  expect([r(), r()]).toEqual(a);
  expect(rngStream(1, 'zombies')()).not.toBe(rngStream(1, 'units')());
  expect(rngStream(1, 'zombies')()).toBe(rngStream(1, 'zombies')());
});

it('rearm keeps the average period at any step rate', () => {
  for (const hz of [20, 60, 7]) {
    let cd = 0;
    let shots = 0;
    for (let i = 0; i < hz * 100; i++) {
      cd -= 1 / hz;
      if (cd > 0) continue;
      cd = rearm(cd, 0.6, 1 / hz);
      shots++;
    }
    expect(Math.abs(shots - 100 / 0.6)).toBeLessThanOrEqual(1);
  }
  expect(rearm(-50, 1, 0.05)).toBeCloseTo(0.95);
});

it('crossed is true when a step passes a multiple of the period', () => {
  expect(crossed(1, 0.25, 1)).toBe(true);
  expect(crossed(0.999, 0.25, 1)).toBe(false);
  expect(crossed(1.25, 0.25, 1)).toBe(false);
  expect(crossed(1.5, 0.25, 1)).toBe(false);
  expect(crossed(0.75, 0.75, 1)).toBe(false);
  expect(crossed(3.5, 3, 1)).toBe(true);
  expect(crossed(2.5, 5, 1)).toBe(true);
});
