// Weather rules: zombie and soldier speed and sight per MAP.weather; clear keeps the old numbers.
import { expect, test } from 'vitest';
import { NIGHT } from '../data/night.ts';
import { UDEF } from '../data/units.ts';
import { WEATHER_SIM } from '../data/weather-sim.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { freshGame, runSim } from '../dev/test-fixtures.ts';
import { stateHash } from '../save/state-hash.ts';
import { G, sight, soldierSpd, zombieSpd } from '../sim/game-state.ts';
import { uSpawn } from '../units/units.ts';
import { Z, zSpawn } from '../zombies/zombies.ts';

type Weather = keyof typeof WEATHER_SIM;
const KINDS = Object.keys(WEATHER_SIM) as Weather[];

const setWeather = (weather: Weather): void => {
  G.map = { ...G.map, weather };
};

function walked(weather: Weather): number {
  freshGame(true);
  setWeather(weather);
  const i = zSpawn(ZTYPE.walker, 0, 50);
  runSim(4);
  return 50 - Z.z[i];
}

test('sight() and soldier speed follow the weather table, night stacks on top', () => {
  freshGame(true);
  for (const w of KINDS) {
    setWeather(w);
    G.night = false;
    expect(sight()).toBeCloseTo(WEATHER_SIM[w].sight);
    expect(soldierSpd()).toBe(WEATHER_SIM[w].sSpd);
    expect(zombieSpd()).toBe(WEATHER_SIM[w].zSpd);
    G.night = true;
    expect(sight()).toBeCloseTo(WEATHER_SIM[w].sight * NIGHT.sight);
  }
});

test('zombies walk zSpd times as fast in each weather', () => {
  const clear = walked('clear');
  for (const w of KINDS) expect(walked(w) / clear).toBeCloseTo(WEATHER_SIM[w].zSpd, 1);
});

test("fog cuts a ranger's reach: a zombie inside range × fog sight is hit, one beyond it is not", () => {
  const d = UDEF.ranger.range * ((1 + WEATHER_SIM.fog.sight) / 2);
  for (const w of ['fog', 'clear'] as const) {
    freshGame(true);
    setWeather(w);
    uSpawn('ranger', 0, 6);
    const i = zSpawn(ZTYPE.walker, 0, 6 + d);
    Z.stun[i] = 1e9;
    runSim(3);
    expect(Z.hp[i] < ZT[ZTYPE.walker].hp).toBe(w === 'clear');
  }
});

test('clear weather leaves the sim as before: factors are 1 and the state hash matches a default game', () => {
  expect(WEATHER_SIM.clear).toEqual({ zSpd: 1, sSpd: 1, sight: 1, zSee: 1, fireSpread: 1, fireBurn: 1, fireHeat: 1 });
  freshGame(true);
  const a = zSpawn(ZTYPE.walker, 0, 50);
  runSim(2);
  const h1 = stateHash();
  freshGame(true);
  setWeather('clear');
  zSpawn(ZTYPE.walker, 0, 50);
  runSim(2);
  expect(a).toBeGreaterThanOrEqual(0);
  expect(stateHash()).toBe(h1);
});
