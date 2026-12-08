// Wetness (wetness.ts): rain raises G.wet, clear weather dries it, wet buildings ignite slower, G.wet is saved.
import { expect, test } from 'vitest';
import { bBurning } from './building-fire.ts';
import { BLD, type Building, placeBuilding } from './buildings.ts';
import { BLD_RULES } from './data/building-rules.ts';
import { SMOKE_SIM } from './data/smoke.ts';
import { WET_RATE, WET_RULE } from './data/wetness.ts';
import { G } from './game-state.ts';
import { loadGame, saveGame } from './save.ts';
import { seedSim } from './sim-rng.ts';
import { bldSmokeOdds, SMK, smokeReset, smokeStep } from './smoke.ts';
import { findSpot, freshGame, runSim } from './test-fixtures.ts';
import { wetStep } from './wetness.ts';

type Weather = keyof typeof WET_RATE;

function setWeather(weather: Weather): void {
  freshGame(true);
  G.map = { ...G.map, weather };
}

/** Seconds until a house beside a burning flare patch burns, starting at wetness `wet`. */
function igniteTime(wet: number): number {
  setWeather('clear');
  G.wet = wet;
  const [x, z] = findSpot('house', 8);
  const b: Building = placeBuilding('house', x, z, true);
  G.hero.zones.push({ x: b.x + b.def.w / 2 + 1, z: b.z, r: 1, dmg: 0, left: 1e6, next: 1e6 });
  let t = 0;
  runSim(120, () => {
    t = G.time;
    return bBurning(b);
  });
  return bBurning(b) ? t : Number.POSITIVE_INFINITY;
}

test('rain and snow raise G.wet toward 1 at their rate, and it stays within 0..1', () => {
  for (const w of ['rain', 'snow'] as const) {
    setWeather(w);
    expect(G.wet).toBe(0);
    wetStep(10);
    expect(G.wet).toBeCloseTo(WET_RATE[w] * 10, 9);
    wetStep(1e6);
    expect(G.wet).toBe(1);
  }
});

test('clear and fog dry G.wet down to 0', () => {
  for (const w of ['clear', 'fog'] as const) {
    setWeather(w);
    G.wet = 0.5;
    wetStep(10);
    expect(G.wet).toBeCloseTo(0.5 + WET_RATE[w] * 10, 9);
    wetStep(1e6);
    expect(G.wet).toBe(0);
  }
});

test('G.wet rises across sim steps in rain, then dries after the weather turns clear', () => {
  setWeather('rain');
  runSim(20);
  const wet = G.wet;
  expect(wet).toBeGreaterThan(0);
  G.map = { ...G.map, weather: 'clear' };
  runSim(20);
  expect(G.wet).toBeLessThan(wet);
});

test('a wet building takes longer to ignite than a dry one', () => {
  expect(WET_RULE.heat).toBeGreaterThan(0);
  const dry = igniteTime(0);
  const wet = igniteTime(1);
  expect(dry).toBeLessThan(120);
  expect(wet).toBeGreaterThan(dry);
});

test('a save round trip keeps G.wet', () => {
  setWeather('rain');
  runSim(10);
  const wet = G.wet;
  expect(wet).toBeGreaterThan(0);
  const s = saveGame();
  G.wet = 0;
  loadGame(s);
  expect(G.wet).toBe(wet);
});

/** Smoke ticks until a lone damaged building starts a cloud (Infinity if none within `ticks`), same seed each run. */
function smokeTicks(wet: number, ticks: number): number {
  freshGame(true);
  G.wet = wet;
  smokeReset();
  seedSim(7);
  const b = BLD.find((x) => x.alive);
  if (!b) throw new Error('no building');
  b.done = true;
  b.hp = b.mhp * BLD_RULES.ignite * 0.5;
  const dt = SMOKE_SIM.tick / 10;
  for (let k = 1; k <= ticks * 10; k++) {
    smokeStep(dt);
    G.time += dt;
    if (SMK.n > 0) return Math.ceil(k / 10);
  }
  return Number.POSITIVE_INFINITY;
}

test('bldSmokeOdds scales the building smoke odds by WET_RULE.smoke with G.wet', () => {
  freshGame(true);
  G.wet = 0;
  expect(bldSmokeOdds()).toBe(SMOKE_SIM.bld);
  G.wet = 1;
  expect(bldSmokeOdds()).toBeCloseTo(SMOKE_SIM.bld * (1 + WET_RULE.smoke), 10);
});

test('a damaged wet building starts a smoke cloud at least as soon as a dry one', () => {
  const dry = smokeTicks(0, 60);
  const wet = smokeTicks(1, 60);
  expect(dry).toBeLessThan(60);
  expect(wet).toBeLessThanOrEqual(dry);
});
