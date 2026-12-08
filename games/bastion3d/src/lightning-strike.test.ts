// Lightning strikes (lightning-strike.ts): only in rain, a seeded tree is lit with rain's burn time.
import { beforeEach, expect, test } from 'vitest';
import { type Building, placeBuilding } from './buildings.ts';
import { BLD_RULES } from './data/building-rules.ts';
import { FIRE } from './data/fire.ts';
import { LIGHTNING } from './data/lightning.ts';
import { WEATHER_SIM } from './data/weather-sim.ts';
import { E, EV } from './events.ts';
import { G } from './game-state.ts';
import { CELL, cellX, cellZ, gBlock, gFire, gHeight, N, NN } from './grid.ts';
import { cornerHeights } from './heights.ts';
import { lightningStep } from './lightning-strike.ts';
import { findSpot, freshGame, runSim } from './test-fixtures.ts';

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

test('a tree strike emits one lightning event at the struck cell', () => {
  let bolts = 0;
  let at: [number, number] | null = null;
  let tree = -1;
  freshGame(true);
  G.map = { ...G.map, weather: 'rain' };
  runSim(
    LIGHTNING.period * 80,
    () => tree >= 0,
    () => {
      for (let i = 0; i < EV.n; i++) {
        if (EV.kind[i] === E.lightning) {
          bolts++;
          at = [EV.x[i], EV.z[i]];
        }
        if (EV.kind[i] === E.treeIgnited) tree = EV.id[i];
      }
    },
  );
  expect(tree).toBeGreaterThanOrEqual(0);
  expect(bolts).toBe(1);
  expect(at).toEqual([cellX(tree), cellZ(tree)]);
});

test('the same seed strikes the same cell at the same time', () => {
  const a = firstStrike('rain');
  const b = firstStrike('rain');
  expect(a).not.toBeNull();
  expect(b).toEqual(a);
});

/** Rain game with one finished tower on a tree-ringed spot; returns it. */
function rodGame(): Building {
  freshGame(true);
  G.map = { ...G.map, weather: 'rain' };
  const [x, z] = findSpot('tower', 8);
  const b = placeBuilding('tower', x, z, true);
  const x0 = (b.cells[0] % N) - 1;
  const z0 = Math.floor(b.cells[0] / N) - 1;
  gBlock[z0 * N + x0] = CELL.tree;
  return b;
}

test('a strike can hit a finished tower: rodDmg hp, bldHit event, adjacent tree lit', () => {
  const b = rodGame();
  const ring = b.cells[0] - N - 1;
  let hit: number | null = null;
  let bolt: [number, number] | null = null;
  runSim(
    LIGHTNING.period * 400,
    () => hit !== null,
    () => {
      for (let i = 0; i < EV.n; i++) {
        if (EV.kind[i] === E.lightning) bolt = [EV.x[i], EV.z[i]];
        if (EV.kind[i] === E.bldHit && EV.id[i] === b.id && hit === null) hit = EV.v[i];
      }
    },
  );
  expect(hit).toBe(LIGHTNING.rodDmg);
  expect(bolt).toEqual([b.x, b.z]);
  expect(b.hp).toBe(b.mhp - LIGHTNING.rodDmg);
  expect(gFire[ring]).toBeGreaterThan(0);
});

test('a rod strike never takes hp below the ignite floor', () => {
  const b = rodGame();
  b.hp = b.mhp * BLD_RULES.ignite + 1;
  runSim(LIGHTNING.period * 400, () => b.hp <= b.mhp * BLD_RULES.ignite);
  expect(b.hp).toBeGreaterThanOrEqual(b.mhp * BLD_RULES.ignite);
});

test('a tree strike picks the highest of the sampled trees: nearly all bolts land on the high half', () => {
  freshGame(true);
  G.map = { ...G.map, weather: 'rain' };
  const hiZ = N / 2;
  for (let c = 0; c < NN; c++) {
    gBlock[c] = CELL.tree;
    gHeight[c] = Math.floor(c / N) >= hiZ ? 5 : 0;
  }
  cornerHeights();
  let high = 0;
  let low = 0;
  for (let k = 1; k <= 400; k++) {
    gFire.fill(0);
    EV.clear();
    G.time = k * LIGHTNING.period;
    lightningStep(0.05);
    for (let i = 0; i < EV.n; i++) {
      if (EV.kind[i] !== E.treeIgnited) continue;
      if (Math.floor(EV.id[i] / N) >= hiZ) high++;
      else low++;
    }
  }
  expect(high).toBeGreaterThan(20);
  expect(low).toBe(0);
});
