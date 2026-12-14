// Building fire (building-fire.ts): burning cells next to a flammable building heat it until it burns, burning
// buildings spread to their neighbours, rain slows the heating.
import { beforeEach, expect, test } from 'vitest';
import { BLD, type Building, placeBuilding } from '../buildings/buildings.ts';
import { BLD_RULES } from '../data/building-rules.ts';
import { BDEF, type BuildingDef, type BuildingKey } from '../data/buildings.ts';
import { FIRE, FIRE_THROUGH } from '../data/fire.ts';
import { BLD_MATERIAL } from '../data/material.ts';
import { WEATHER_SIM } from '../data/weather-sim.ts';
import { findSpot, freshGame, runSim } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { CELL, FLOW, gBlock, gFire, N, WALL_TOUCHED } from '../world/grid.ts';
import { bBurning, igniteBuilding } from './building-fire.ts';

type Weather = keyof typeof WEATHER_SIM;
const BURN_DPS = (b: Building): number => BLD_RULES.burnDps * (b.def.flammable ?? 0);

/** A finished building of `key` plus a burning flare patch touching its east side; returns the building. */
function setup(key: BuildingKey, weather: Weather = 'clear'): Building {
  freshGame(true);
  G.map = { ...G.map, weather };
  const [x, z] = findSpot(key, 8);
  const b = placeBuilding(key, x, z, true);
  G.hero.zones.push({ x: b.x + b.def.w / 2 + 1, z: b.z, r: 1, dmg: 0, left: 1e6, next: 1e6 });
  return b;
}

/** Seconds until b burns (or `max`). */
function timeToBurn(b: Building, max: number): number {
  let t = 0;
  runSim(max, () => {
    t = G.time;
    return bBurning(b);
  });
  return bBurning(b) ? t : Number.POSITIVE_INFINITY;
}

beforeEach(() => EV.clear());

test('flammable ratings: house / saw / barracks high, tower medium, walls and camp low or none', () => {
  const f = (k: BuildingKey): number => (BDEF[k] as BuildingDef).flammable ?? 0;
  for (const k of ['house', 'saw', 'barracks'] as const) expect(f(k)).toBeGreaterThan(f('tower'));
  expect(f('tower')).toBeGreaterThan(f('wall'));
  expect(f('wall')).toBeGreaterThanOrEqual(f('swall'));
  expect(f('cc')).toBe(0);
});

test('a house next to burning ground heats up, ignites and loses hp at burnDps x flammable', () => {
  const b = setup('house');
  const t = timeToBurn(b, 30);
  expect(t).toBeGreaterThan(0);
  expect(t).toBeLessThan(30);
  EV.clear();
  const hits: number[] = [];
  const hp0 = b.hp;
  runSim(2, undefined, () => {
    for (let i = 0; i < EV.n; i++) if (EV.kind[i] === E.bldHit && EV.id[i] === b.id) hits.push(EV.v[i]);
  });
  expect(hits.length).toBeGreaterThan(0);
  expect(hp0 - b.hp).toBeCloseTo(
    hits.reduce((s, v) => s + v, 0),
    6,
  );
  expect(hp0 - b.hp).toBeCloseTo(BURN_DPS(b) * 2, 0);
});

test('a building outside FIRE_THROUGH stops burning at the hp fraction where the view shows flame and stands', () => {
  expect('tower' in FIRE_THROUGH).toBe(false);
  const b = setup('tower');
  runSim(120);
  expect(b.alive).toBe(true);
  expect(b.hp).toBeCloseTo(b.mhp * BLD_RULES.ignite, 6);
  expect(bBurning(b)).toBe(false);
});

test('burn-through: a burning house falls at FIRE_THROUGH.house.dps below the floor', () => {
  const b = setup('house');
  runSim(60, () => b.hp < b.mhp * BLD_RULES.ignite - 1e-6);
  const t0 = G.time;
  const hp0 = b.hp;
  expect(b.alive).toBe(true);
  runSim(5);
  expect(hp0 - b.hp).toBeCloseTo(FIRE_THROUGH.house.dps * (G.time - t0), 0);
  runSim(60, () => !b.alive);
  expect(b.alive).toBe(false);
  expect(b.hp).toBe(0);
});

test('burn-through: a burning wooden wall is destroyed and its cells open for the flow field', () => {
  const b = setup('wall');
  const cell = b.cells[0];
  const n0 = WALL_TOUCHED.n;
  gFire[cell] = 200;
  runSim(120, () => !b.alive);
  expect(b.alive).toBe(false);
  expect(gBlock[cell]).toBe(CELL.free);
  expect(FLOW.dirty).toBe(true);
  expect(WALL_TOUCHED.n).toBeGreaterThan(n0);
});

test('burn-through: a stone wall set alight is not destroyed', () => {
  expect(BLD_MATERIAL.swall).toBe('stone');
  freshGame(true);
  const [x, z] = findSpot('swall', 8);
  const b = placeBuilding('swall', x, z, true);
  const hp0 = b.hp;
  igniteBuilding(b);
  runSim(120);
  expect(b.alive).toBe(true);
  expect(b.hp).toBe(hp0);
});

test('buildings with flammable 0 never catch fire', () => {
  for (const k of ['cc', 'swall'] as const) {
    const b = setup(k);
    runSim(30);
    expect(bBurning(b)).toBe(false);
    expect(b.hp).toBe(b.mhp);
  }
});

/** Lights every cell around b's footprint, then returns how many fire ticks of heat b has taken (whole number). */
function heatTicks(key: BuildingKey): number {
  freshGame(true);
  G.rules = { ...G.rules, fireSpread: 'normal' };
  const [x, z] = findSpot(key, 8);
  const b = placeBuilding(key, x, z, true);
  const w = b.def.w;
  const x0 = (b.cells[0] % N) - 1;
  const z0 = Math.floor(b.cells[0] / N) - 1;
  for (let dz = 0; dz < w + 2; dz++)
    for (let dx = 0; dx < w + 2; dx++)
      if (dx === 0 || dz === 0 || dx === w + 1 || dz === w + 1) gFire[(z0 + dz) * N + x0 + dx] = 200;
  runSim(FIRE.tick * 2);
  const perTick = (b.def.flammable ?? 0) * BLD_RULES.heatRate * (4 * w + 4) * FIRE.tick;
  const k = b.heat / perTick;
  expect(k).toBeCloseTo(Math.round(k), 6);
  return Math.round(k);
}

test('heat gain per tick is flammable x heatRate x burning ring cells, for every size', () => {
  expect(heatTicks('house')).toBeGreaterThan(0);
  expect(heatTicks('tower')).toBe(heatTicks('house'));
  expect(heatTicks('barracks')).toBe(heatTicks('house'));
});

test('rain halves heat gain: ignition takes about twice as long', () => {
  const clear = timeToBurn(setup('house', 'clear'), 60);
  const rainHouse = setup('house', 'rain');
  let rain = 0;
  runSim(60, () => {
    G.wet = 0; // wetness has its own test (wetness.test.ts)
    rain = G.time;
    return bBurning(rainHouse);
  });
  expect(clear).toBeGreaterThan(0);
  expect(rain / clear).toBeGreaterThan(1.7);
  expect(rain / clear).toBeLessThan(2.3);
  expect(WEATHER_SIM.rain.fireHeat).toBe(0.5);
});

test('a burning building lights the touching building beyond the patch', () => {
  const a = setup('house');
  const side = placeBuilding('house', a.x - a.def.w, a.z, true);
  G.hero.zones[0].left = 1e6;
  runSim(60);
  expect(a.hp).toBeLessThan(a.mhp);
  expect(side.hp).toBeLessThan(side.mhp);
});

test('no fire, no heat: buildings stay whole and cold', () => {
  freshGame(true);
  const [x, z] = findSpot('house', 8);
  placeBuilding('house', x, z, true);
  runSim(20);
  for (const b of BLD) {
    expect(b.heat).toBe(0);
    expect(b.hp).toBe(b.mhp);
  }
});

test('heat cools once the fire is gone', () => {
  const b = setup('house');
  runSim(FIRE.tick * 6);
  expect(b.heat).toBeGreaterThan(0);
  G.hero.zones.length = 0;
  runSim(30);
  expect(b.heat).toBe(0);
  expect(bBurning(b)).toBe(false);
});

test('save and load keep heat; a loaded game continues the same', () => {
  const b = setup('house');
  runSim(FIRE.tick * 6);
  const heat = b.heat;
  expect(heat).toBeGreaterThan(0);
  const save = saveGame();
  const hash = stateHash();
  runSim(10);
  const after = stateHash();
  loadGame(save);
  expect(stateHash()).toBe(hash);
  expect(BLD[b.id].heat).toBe(heat);
  runSim(10);
  expect(stateHash()).toBe(after);
});

test('a burning wall loses hp with the wall upkeep: flow cost flagged soft, model redraw recorded', () => {
  const b = setup('wall');
  expect(b.def.wall).toBe(true);
  FLOW.soft = false;
  const n0 = WALL_TOUCHED.n;
  const hp0 = b.hp;
  gFire[b.cells[0]] = 200;
  runSim(5, () => b.hp < hp0);
  expect(b.hp).toBeLessThan(hp0);
  expect(FLOW.soft).toBe(true);
  expect(WALL_TOUCHED.n).toBeGreaterThan(n0);
});
