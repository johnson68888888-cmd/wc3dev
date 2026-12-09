// Slope speed: 1 on the flat, below 1 uphill, above 1 downhill, clamped; a seeded run on tilted ground stays
// deterministic; a walking zombie and a soldier on a move order run slower uphill and faster downhill (sim wiring).
import { beforeEach, expect, test } from 'vitest';
import { command } from './commands.ts';
import { SLOPE } from './data/game.ts';
import { ZTYPE } from './data/zombies.ts';
import { EV } from './events.ts';
import { computeFlow } from './flow.ts';
import { newGame } from './game.ts';
import { G } from './game-state.ts';
import { CELL, cellX, gBlock, gHeight, HALF, NN } from './grid.ts';
import { cornerHeights } from './heights.ts';
import { SIM_HZ, simStep } from './sim.ts';
import { slopeSpeed, snowSpeed } from './slope-speed.ts';
import { stateHash } from './state-hash.ts';
import { freshGame, runSim } from './test-fixtures.ts';
import { uSpawn } from './units.ts';
import { Z, zSpawn } from './zombies.ts';

/** Ground rising `rise` m per metre along +x over the whole map. */
function tilt(rise: number): void {
  for (let c = 0; c < NN; c++) {
    gBlock[c] = CELL.free;
    gHeight[c] = (cellX(c) - HALF) * rise;
  }
  cornerHeights();
}

beforeEach(() => newGame(1, 5));

test('flat ground = 1, uphill slower, downhill faster', () => {
  tilt(0);
  expect(slopeSpeed(0, 0, SLOPE.probe, 0)).toBe(1);
  expect(slopeSpeed(0, 0, 0, 0)).toBe(1);
  tilt(0.1);
  const up = slopeSpeed(0, 0, SLOPE.probe, 0);
  const down = slopeSpeed(0, 0, -SLOPE.probe, 0);
  expect(up).toBeCloseTo(1 - 0.1 * SLOPE.up, 4);
  expect(down).toBeCloseTo(1 + 0.1 * SLOPE.down, 4);
  expect(up).toBeLessThan(1);
  expect(down).toBeGreaterThan(1);
  expect(slopeSpeed(0, 0, 0, SLOPE.probe)).toBe(1);
});

test('the factor is clamped to the table range on steep ground', () => {
  tilt(5);
  expect(slopeSpeed(0, 0, SLOPE.probe, 0)).toBe(SLOPE.min);
  expect(slopeSpeed(0, 0, -SLOPE.probe, 0)).toBe(SLOPE.max);
});

test('a seeded run on tilted ground gives the same state hash', () => {
  const run = (): string => {
    newGame(1, 7);
    tilt(0.15);
    for (let i = 0; i < 900; i++) {
      simStep(1 / SIM_HZ);
      EV.clear();
    }
    return stateHash();
  };
  const a = run();
  expect(run()).toBe(a);
});

const WALK_SEC = 3;

/** Distance a lone active walker covers in WALK_SEC walking toward the camp from (x0, 0) over ground rising `rise`. */
function zombieRun(rise: number, x0: number): number {
  freshGame(true);
  tilt(rise);
  computeFlow();
  const i = zSpawn(ZTYPE.walker, x0, 0, true);
  const [sx, sz] = [Z.x[i], Z.z[i]];
  runSim(WALK_SEC);
  return Math.hypot(Z.x[i] - sx, Z.z[i] - sz);
}

/** Distance a ranger covers in WALK_SEC on a far move order along `dir` (+1 = +x) over ground rising `rise`. */
function soldierRun(rise: number, dir: number): number {
  freshGame(true);
  tilt(rise);
  const s = uSpawn('ranger', 0, 0);
  expect(command({ t: 'order', kind: 'move', ids: [s.id], x: dir * 40, z: 0 })).toBe('');
  runSim(WALK_SEC);
  return Math.hypot(s.x, s.z);
}

test('a walking zombie covers less ground uphill than on the flat and more downhill', () => {
  const flat = zombieRun(0, 20);
  const up = zombieRun(0.1, -20); // walks +x, up the rise
  const down = zombieRun(0.1, 20); // walks -x, down the rise
  expect(up).toBeLessThan(flat * 0.98);
  expect(down).toBeGreaterThan(flat * 1.02);
});

test('a soldier on a move order covers less ground uphill than on the flat and more downhill', () => {
  const flat = soldierRun(0, 1);
  const up = soldierRun(0.1, 1);
  const down = soldierRun(0.1, -1);
  expect(up).toBeLessThan(flat * 0.98);
  expect(down).toBeGreaterThan(flat * 1.02);
});

test('rain and snow make climbs slower and descents less rewarding; flat stays 1; clamp holds', () => {
  const at = (weather: 'clear' | 'rain' | 'snow' | 'fog', rise: number, dir: number): number => {
    G.map = { ...G.map, weather };
    tilt(rise);
    return slopeSpeed(0, 0, dir * SLOPE.probe, 0);
  };
  for (const w of ['rain', 'snow'] as const) {
    expect(at(w, 0.1, 1)).toBeLessThan(at('clear', 0.1, 1));
    expect(at(w, 0.1, 1)).toBeCloseTo(1 - 0.1 * SLOPE.up * SLOPE.wet[w].up, 4);
    expect(at(w, 0.1, -1)).toBeLessThan(at('clear', 0.1, -1));
    expect(at(w, 0.1, -1)).toBeCloseTo(1 + 0.1 * SLOPE.down * SLOPE.wet[w].down, 4);
    expect(at(w, 0.1, -1)).toBeGreaterThan(1);
    expect(at(w, 5, 1)).toBe(SLOPE.min);
    expect(at(w, 5, -1)).toBe(SLOPE.max);
  }
  expect(at('fog', 0.1, 1)).toBe(at('clear', 0.1, 1));
  for (const w of ['clear', 'rain', 'snow', 'fog'] as const) expect(at(w, 0, 1)).toBe(1);
});

test('snowSpeed is 1 when no snow lies, on a cold fireless spot', () => {
  G.snow = 0;
  expect(snowSpeed(0, 0)).toBe(1);
});
