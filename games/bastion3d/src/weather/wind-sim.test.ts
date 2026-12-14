// Sim wind (wind-sim.ts): a pure function of seed, weather and time; slow turn; calm in rain and fog, gusty when clear.
import { expect, it } from 'vitest';
import { WIND_SIM } from '../data/fire.ts';
import type { MapSpec } from '../data/map.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { G } from '../sim/game-state.ts';
import { windAt, windOf } from './wind-sim.ts';

type Weather = MapSpec['weather'];
const WEATHERS = Object.keys(WIND_SIM.weather) as Weather[];

function samples(seed: number, weather: Weather, secs: number, dt = 0.5): { dir: number; amp: number }[] {
  const out: { dir: number; amp: number }[] = [];
  for (let t = 0; t <= secs; t += dt) out.push({ ...windOf(seed, weather, t) });
  return out;
}

it('is a pure function of seed, weather and time; another seed differs', () => {
  expect(samples(7, 'clear', 600)).toEqual(samples(7, 'clear', 600));
  const a = windOf(7, 'clear', 100).dir;
  windOf(8, 'clear', 100);
  expect(windOf(7, 'clear', 100).dir).toBe(a);
  expect(samples(8, 'clear', 600)).not.toEqual(samples(7, 'clear', 600));
});

it('windAt reads the current map and time', () => {
  freshGame(true);
  G.map = { ...G.map, weather: 'fog' };
  const w = windAt(123);
  expect(w.dir).toBe(windOf(G.map.seed, 'fog', 123).dir);
  expect(w.amp).toBe(windOf(G.map.seed, 'fog', 123).amp);
});

it('strength stays within 0..1 in every weather', () => {
  for (const weather of WEATHERS)
    for (const s of samples(3, weather, 3600, 1)) {
      expect(s.amp).toBeGreaterThanOrEqual(0);
      expect(s.amp).toBeLessThanOrEqual(1);
    }
});

it('the direction turns slowly: never faster than the sum of the data swings and periods allow', () => {
  const limit = WIND_SIM.turn.reduce((sum, c) => sum + (c.swing * 2 * Math.PI) / c.period, 0);
  const dt = 0.5;
  const s = samples(5, 'clear', 1800, dt);
  let moved = 0;
  for (let i = 1; i < s.length; i++) {
    expect(Math.abs(s[i].dir - s[i - 1].dir)).toBeLessThanOrEqual(limit * dt + 1e-9);
    moved = Math.max(moved, Math.abs(s[i].dir - s[0].dir));
  }
  expect(moved).toBeGreaterThan(0.5);
});

it('rain and fog are calm, clear is gusty', () => {
  const mean = (w: Weather, f: (a: number[]) => number): number => {
    let sum = 0;
    for (let seed = 1; seed <= 8; seed++) sum += f(samples(seed, w, 1800, 1).map((s) => s.amp));
    return sum / 8;
  };
  const peak = (a: number[]): number => Math.max(...a);
  const swing = (a: number[]): number => Math.max(...a) - Math.min(...a);
  for (const calm of ['rain', 'fog'] as const) {
    expect(mean(calm, peak)).toBeLessThan(mean('clear', peak));
    expect(mean(calm, swing)).toBeLessThan(mean('clear', swing));
  }
  expect(mean('clear', swing)).toBeGreaterThan(0.3);
});
