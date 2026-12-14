// Wind forecast: scan of the pure sim wind on a fixed seed agrees with brute-force sampling.
import { expect, it } from 'vitest';
import { windOf } from '../weather/wind-sim.ts';
import { windBand, windBandName } from './weather-text.ts';
import { FORECAST, forecastMark, forecastTipLine, windForecast } from './wind-forecast.ts';

const SEED = 7;

it('finds the first stronger band exactly where brute force does', () => {
  let found = 0;
  for (let t = 0; t < 600; t += 7) {
    const f = windForecast(SEED, 'clear', t);
    const nowBand = windBand(windOf(SEED, 'clear', t).amp);
    let want = -1;
    for (let s = FORECAST.step; s <= FORECAST.horizon; s += FORECAST.step)
      if (windBand(windOf(SEED, 'clear', t + s).amp) > nowBand) {
        want = s;
        break;
      }
    expect(f.bandIn).toBe(want);
    if (want >= 0) {
      found++;
      expect(f.band).toBe(windBand(windOf(SEED, 'clear', t + want).amp));
      expect(f.band).toBeGreaterThan(nowBand);
    }
  }
  expect(found).toBeGreaterThan(0);
});

it('peak is a local maximum and trend compares it with now', () => {
  let ups = 0;
  let downs = 0;
  for (let t = 0; t < 600; t += 5) {
    const f = windForecast(SEED, 'clear', t);
    expect(f.peakIn).toBeGreaterThan(0);
    const at = (s: number): number => windOf(SEED, 'clear', t + s).amp;
    const now = at(0);
    const peak = at(f.peakIn);
    expect(peak).toBeGreaterThan(at(f.peakIn - FORECAST.step));
    expect(peak).toBeGreaterThanOrEqual(at(f.peakIn + FORECAST.step));
    expect(f.trend).toBe(peak - now > FORECAST.flat ? 1 : peak - now < -FORECAST.flat ? -1 : 0);
    if (f.trend > 0) ups++;
    if (f.trend < 0) downs++;
  }
  expect(ups).toBeGreaterThan(0);
  expect(downs).toBeGreaterThan(0);
});

it('is deterministic and the scan is pure', () => {
  const a = { ...windForecast(SEED, 'clear', 100) };
  windForecast(SEED + 1, 'rain', 300);
  expect({ ...windForecast(SEED, 'clear', 100) }).toEqual(a);
});

it('texts: mark follows trend, tip names the band', () => {
  expect(forecastMark({ bandIn: -1, band: 0, peakIn: 3, trend: 1 })).toBe('▲');
  expect(forecastMark({ bandIn: -1, band: 0, peakIn: 3, trend: -1 })).toBe('▼');
  expect(forecastMark({ bandIn: -1, band: 0, peakIn: -1, trend: 0 })).toBe('');
  expect(forecastTipLine({ bandIn: 12, band: 3, peakIn: 3, trend: 1 })).toBe(`12 秒后：${windBandName(3)}`);
});
