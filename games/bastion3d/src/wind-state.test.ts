// Wind state: seeded and repeatable, strength within 0..1, slow turning, harder gusts in rain.
import { describe, expect, it } from 'vitest';
import { WATER_LOOK } from './data/terrain.ts';
import { WIND_STATE as S } from './data/weather.ts';
import { WindState } from './wind-state.ts';

function run(seed: number, weather: keyof typeof S.weather, secs: number) {
  const w = new WindState();
  w.reset(seed, weather);
  const amps: number[] = [];
  const dirs: number[] = [w.dir];
  for (let i = 0; i < secs * 10; i++) {
    w.step(0.1);
    amps.push(w.amp);
    dirs.push(w.dir);
  }
  return { w, amps, dirs };
}

describe('wind state', () => {
  it('same seed and weather give the same wind; another seed differs', () => {
    expect(run(7, 'clear', 120).amps).toEqual(run(7, 'clear', 120).amps);
    expect(run(8, 'clear', 120).amps).not.toEqual(run(7, 'clear', 120).amps);
  });

  it('strength stays within 0..1 and the vector follows direction × strength × speed', () => {
    for (const weather of Object.keys(S.weather) as (keyof typeof S.weather)[]) {
      const { w, amps } = run(3, weather, 300);
      for (const a of amps) {
        expect(a).toBeGreaterThanOrEqual(0);
        expect(a).toBeLessThanOrEqual(1);
      }
      expect(Math.hypot(w.x, w.z)).toBeCloseTo(w.amp * S.speed, 6);
      expect(Math.atan2(w.z, w.x)).toBeCloseTo(Math.atan2(Math.sin(w.dir), Math.cos(w.dir)), 6);
    }
  });

  it('the direction turns slowly, never faster than the data limit', () => {
    const { dirs } = run(5, 'rain', 600);
    for (let i = 1; i < dirs.length; i++)
      expect(Math.abs(dirs[i] - dirs[i - 1])).toBeLessThanOrEqual(S.turn * 0.1 + 1e-9);
    expect(Math.abs(dirs[dirs.length - 1] - dirs[0])).toBeGreaterThan(0);
  });

  it('gusts peak harder in rain than in clear weather, and the wind is never constant', () => {
    const peak = (weather: keyof typeof S.weather): number => {
      let sum = 0;
      for (let seed = 1; seed <= 8; seed++) sum += Math.max(...run(seed, weather, 600).amps);
      return sum / 8;
    };
    expect(peak('rain')).toBeGreaterThan(peak('clear'));
    const { amps } = run(2, 'rain', 600);
    expect(Math.max(...amps) - Math.min(...amps)).toBeGreaterThan(S.weather.rain.gust[0]);
  });

  it('the water clock is continuous: a step adds dt..dt*(1+windRate), even late in a session across gusts', () => {
    const w = new WindState();
    w.reset(4, 'rain');
    const dt = 0.05;
    let prev = w.waterT;
    let minAmp = 1;
    let maxAmp = 0;
    for (let i = 0; i < 20 * 3600; i++) {
      w.step(dt);
      const d = w.waterT - prev;
      expect(d).toBeGreaterThanOrEqual(dt - 1e-9);
      expect(d).toBeLessThanOrEqual(dt * (1 + WATER_LOOK.windRate) + 1e-9);
      prev = w.waterT;
      if (i > 20 * 3000) {
        minAmp = Math.min(minAmp, w.amp);
        maxAmp = Math.max(maxAmp, w.amp);
      }
    }
    expect(maxAmp - minAmp).toBeGreaterThan(0.1);
  });
});
