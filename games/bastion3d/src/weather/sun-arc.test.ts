// sunDir: elevation lowest at dawn / dusk, highest mid-day; azimuth sweeps SUN.sweep; unit length.
import { describe, expect, it } from 'vitest';
import { SUN } from '../data/sun-arc.ts';
import { sunDir } from './sun-arc.ts';

const elev = (d: number[]): number => Math.asin(d[1]);
const az = (d: number[]): number => Math.atan2(d[2], d[0]);

describe('sunDir', () => {
  it('is a unit vector', () => {
    for (const t of [0, 0.2, 0.5, 0.9, 1]) {
      const d = sunDir(t);
      expect(Math.hypot(d[0], d[1], d[2])).toBeCloseTo(1, 9);
    }
  });
  it('elevation is SUN.low at the ends and SUN.high mid-day', () => {
    expect(elev(sunDir(0))).toBeCloseTo(SUN.low, 9);
    expect(elev(sunDir(1))).toBeCloseTo(SUN.low, 9);
    expect(elev(sunDir(0.5))).toBeCloseTo(SUN.high, 9);
    expect(elev(sunDir(0.25))).toBeGreaterThan(SUN.low);
    expect(elev(sunDir(0.25))).toBeLessThan(SUN.high);
  });
  it('azimuth sweeps SUN.sweep from dawn to dusk', () => {
    expect(az(sunDir(1)) - az(sunDir(0))).toBeCloseTo(SUN.sweep, 9);
    expect(az(sunDir(0.5))).toBeCloseTo(SUN.az, 9);
  });
  it('clamps t01 and reuses the output', () => {
    expect(sunDir(-3)).toEqual(sunDir(0));
    const out: [number, number, number] = [0, 0, 0];
    expect(sunDir(0.5, out)).toBe(out);
  });
});
