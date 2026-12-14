// Zombie sight per weather: the radius for picking a soldier to chase (and to wake to) scales by WEATHER_SIM zSee.
import { expect, test } from 'vitest';
import { UDEF } from '../data/units.ts';
import { WEATHER_SIM } from '../data/weather-sim.ts';
import { ZOMBIE } from '../data/zombies.ts';
import { dummy, freeNear, freshGame, openGround } from '../dev/test-fixtures.ts';
import { G } from '../sim/game-state.ts';
import { solIndex } from '../units/soldier-grid.ts';
import { SOL, uSpawn } from '../units/units.ts';
import { nearestSoldier, soldierNear } from './guard.ts';

type Weather = keyof typeof WEATHER_SIM;
const setWeather = (weather: Weather): void => {
  G.map = { ...G.map, weather };
};

// a distance chased on clear but beyond fog's reduced radius
const D = (ZOMBIE.solRange + ZOMBIE.solRange * WEATHER_SIM.fog.zSee) / 2;

test('data: clear keeps the full radius, every other weather shortens it', () => {
  expect(WEATHER_SIM.clear.zSee).toBe(1);
  for (const w of ['rain', 'snow', 'fog'] as const) expect(WEATHER_SIM[w].zSee).toBeLessThan(1);
  expect(D).toBeLessThan(ZOMBIE.solRange);
  expect(D).toBeGreaterThan(ZOMBIE.solRange * WEATHER_SIM.fog.zSee);
});

test('a soldier at D m is chased on clear and ignored in fog', () => {
  freshGame(true);
  const [x, z] = freeNear(0, 7);
  openGround(x, z, 12);
  const s = uSpawn('ranger', x, z + D);
  const i = dummy(x, z);
  solIndex();
  setWeather('clear');
  expect(nearestSoldier(i)).toBe(SOL.indexOf(s));
  setWeather('fog');
  expect(nearestSoldier(i)).toBe(-1);
});

test('the wake radius shrinks the same way', () => {
  freshGame(true);
  const [x, z] = freeNear(0, 7);
  openGround(x, z, 14);
  const d = (ZOMBIE.wakeSoldier + ZOMBIE.wakeSoldier * WEATHER_SIM.fog.zSee) / 2;
  uSpawn('ranger', x, z + d);
  const i = dummy(x, z);
  solIndex();
  setWeather('clear');
  expect(soldierNear(i)).toBe(true);
  setWeather('fog');
  expect(soldierNear(i)).toBe(false);
});

test('taunt still ranks a guardsman inside the fog radius before a nearer ranger', () => {
  freshGame(true);
  setWeather('fog');
  const [x, z] = freeNear(0, 7);
  openGround(x, z, 12);
  const T = UDEF.guardsman.taunt ?? 0;
  const reach = Math.min(T, ZOMBIE.solRange * WEATHER_SIM.fog.zSee) - 0.5;
  const ranger = uSpawn('ranger', x, z + 0.5);
  const guard = uSpawn('guardsman', x, z + 1 + reach);
  const i = dummy(x, z + 1);
  solIndex();
  expect(nearestSoldier(i)).toBe(SOL.indexOf(guard));
  guard.z = z + 1 + T + 0.4;
  solIndex();
  expect(nearestSoldier(i)).toBe(SOL.indexOf(ranger));
});
