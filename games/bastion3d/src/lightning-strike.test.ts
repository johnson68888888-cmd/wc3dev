// Lightning strikes (lightning-strike.ts): only in rain, a seeded tree is lit with rain's burn time.
import { beforeEach, expect, test } from 'vitest';
import { FIRE } from './data/fire.ts';
import { LIGHTNING } from './data/lightning.ts';
import { WEATHER_SIM } from './data/weather-sim.ts';
import { E, EV } from './events.ts';
import { G } from './game-state.ts';
import { gFire } from './grid.ts';
import { freshGame, runSim } from './test-fixtures.ts';

type Weather = keyof typeof WEATHER_SIM;
const SPAN = LIGHTNING.period * 80;
const QUIET = LIGHTNING.period * 12;

interface Strike {
  cell: number;
  burnSec: number;
  at: number;
}

/** First treeIgnited within `sec` of a game with no other fire source: that one is the bolt. */
function firstStrike(weather: Weather, sec = SPAN): Strike | null {
  freshGame(true);
  G.map = { ...G.map, weather };
  let found: Strike | null = null;
  runSim(
    sec,
    () => found !== null,
    () => {
      for (let i = 0; i < EV.n; i++) {
        if (EV.kind[i] === E.treeIgnited && !found) found = { cell: EV.id[i], burnSec: EV.v[i], at: G.time };
      }
    },
  );
  return found;
}

beforeEach(() => EV.clear());

test('no strike in clear, snow or fog weather', () => {
  for (const w of ['clear', 'snow', 'fog'] as const) {
    expect(firstStrike(w, QUIET)).toBeNull();
    expect(gFire.every((v) => v === 0)).toBe(true);
  }
});

test('in rain over many periods a tree is struck, on a period boundary, with rain burn time', () => {
  const s = firstStrike('rain');
  expect(s).not.toBeNull();
  if (!s) return;
  expect(gFire[s.cell]).toBeGreaterThan(0);
  expect(s.burnSec).toBeCloseTo(FIRE.burn * WEATHER_SIM.rain.fireBurn, 6);
  expect(s.at % LIGHTNING.period).toBeLessThan(0.1);
});

test('the same seed strikes the same cell at the same time', () => {
  const a = firstStrike('rain');
  const b = firstStrike('rain');
  expect(a).not.toBeNull();
  expect(b).toEqual(a);
});
