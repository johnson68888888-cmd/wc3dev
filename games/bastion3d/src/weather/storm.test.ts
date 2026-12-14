// Vitest: strikes come at seeded gaps within STORM.gap, at distances within STORM.dist, the same for the same seed.
import { describe, expect, it } from 'vitest';
import { STORM } from '../data/weather.ts';
import { Storm } from './storm.ts';

function strikes(seed: number, secs: number): { t: number; dist: number; power: number }[] {
  const s = new Storm(seed);
  const out: { t: number; dist: number; power: number }[] = [];
  for (let t = 0; t < secs; t += 0.05) if (s.step(0.05)) out.push({ t, dist: s.dist, power: s.power });
  return out;
}

describe('Storm', () => {
  it('repeats for the same seed and differs for another', () => {
    expect(strikes(7, 600)).toEqual(strikes(7, 600));
    expect(strikes(7, 600)).not.toEqual(strikes(8, 600));
  });

  it('strikes at gaps and distances inside the table, weaker when farther', () => {
    const a = strikes(3, 1200);
    expect(a.length).toBeGreaterThan(1200 / STORM.gap[1] - 1);
    for (let i = 1; i < a.length; i++) {
      expect(a[i].t - a[i - 1].t).toBeGreaterThanOrEqual(STORM.gap[0] - 0.1);
      expect(a[i].t - a[i - 1].t).toBeLessThanOrEqual(STORM.gap[1] + 0.1);
    }
    for (const k of a) {
      expect(k.dist).toBeGreaterThanOrEqual(STORM.dist[0]);
      expect(k.dist).toBeLessThanOrEqual(STORM.dist[1]);
      expect(k.power).toBeCloseTo(
        1 - (1 - STORM.far) * ((k.dist - STORM.dist[0]) / (STORM.dist[1] - STORM.dist[0])),
        6,
      );
    }
  });
});
