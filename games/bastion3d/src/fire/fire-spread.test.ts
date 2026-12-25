// Fire spread (fire-spread.ts): burning ground lights adjacent trees, lit trees spread and are felled, weather slows
// Save 90 includes the rolling resource ledger in the simulation hash.
// it.
import { beforeEach, expect, test } from 'vitest';
import { FIRE } from '../data/fire.ts';
import { LEGEND } from '../data/legend.ts';
import { MAP_SIZES } from '../data/map.ts';
import { WEATHER_SIM } from '../data/weather-sim.ts';
import { freshGame, runSim } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { windAt } from '../weather/wind-sim.ts';
import { CELL, cellX, cellZ, gBlock, gFire, N, NN, TREE_FELLS, trees } from '../world/grid.ts';

type Weather = keyof typeof WEATHER_SIM;

/** A free cell next to a tree, in the middle of the forest as far as the layout allows. */
function edge(): number {
  const mid = (N / 2) | 0;
  let best = -1;
  let bestD = Number.POSITIVE_INFINITY;
  for (let c = 0; c < NN; c++) {
    if (gBlock[c] !== CELL.free) continue;
    let near = 0;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) near += +(gBlock[c + dz * N + dx] === CELL.tree);
    const d = Math.hypot((c % N) - mid, Math.floor(c / N) - mid);
    if (near >= 3 && d < bestD) {
      best = c;
      bestD = d;
    }
  }
  return best;
}

function setup(weather: Weather, left = 1e6): number {
  freshGame(true);
  G.map = { ...G.map, weather };
  const c = edge();
  G.hero.zones.push({ x: cellX(c), z: cellZ(c), r: 3, dmg: 0, left, next: 1e6 });
  return c;
}

interface Run {
  ignited: number[];
  felled: number[];
  burnSec: number[];
}
function burnFor(sec: number): Run {
  const out: Run = { ignited: [], felled: [], burnSec: [] };
  runSim(sec, undefined, () => {
    for (let i = 0; i < EV.n; i++) {
      if (EV.kind[i] === E.treeIgnited) {
        out.ignited.push(EV.id[i]);
        out.burnSec.push(EV.v[i]);
      }
      if (EV.kind[i] === E.treeFelled) out.felled.push(EV.id[i]);
    }
  });
  return out;
}

beforeEach(() => EV.clear());

test('no burning ground: no cell burns and no tree is felled', () => {
  freshGame(true);
  const n = trees.length;
  const r = burnFor(20);
  expect(r.ignited).toEqual([]);
  expect(gFire.every((v) => v === 0)).toBe(true);
  expect(trees.length).toBe(n);
});

test('a burning patch lights the trees beside it, then they spread and are felled', () => {
  setup('clear');
  const n = trees.length;
  const r = burnFor(60);
  expect(r.ignited.length).toBeGreaterThan(0);
  expect(r.felled.length).toBeGreaterThan(0);
  for (const c of r.felled) expect(r.ignited).toContain(c);
  for (const c of r.felled) expect(gBlock[c]).toBe(CELL.free);
  expect(new Set(r.felled).size).toBe(r.felled.length);
  expect(trees.length).toBe(n - r.felled.length);
  expect(TREE_FELLS.felled).toBe(r.felled.length);
  // the fire went further than the patch's 3 m: some ignited tree stands outside it
  const c0 = edge();
  expect(r.ignited.some((c) => Math.hypot(cellX(c) - cellX(c0), cellZ(c) - cellZ(c0)) > 4)).toBe(true);
});

test('a tree burns FIRE.burn s (× weather) before it falls', () => {
  setup('clear');
  const r = burnFor(30);
  for (const s of r.burnSec) expect(s).toBeCloseTo(FIRE.burn * WEATHER_SIM.clear.fireBurn, 6);
  setup('rain');
  const w = burnFor(30);
  expect(w.burnSec.length).toBeGreaterThan(0);
  for (const s of w.burnSec) expect(s).toBeCloseTo(FIRE.burn * WEATHER_SIM.rain.fireBurn, 6);
});

test('rain and snow spread the fire to fewer trees than clear weather', () => {
  const reach = (w: Weather): number => {
    setup(w);
    return new Set(burnFor(40).ignited).size;
  };
  const clear = reach('clear');
  expect(clear).toBeGreaterThan(0);
  expect(reach('rain')).toBeLessThan(clear);
  expect(reach('snow')).toBeLessThan(clear);
});

test('an ember patch that has not started burning, or a spent patch, lights nothing', () => {
  const c = setup('clear', 0);
  G.hero.embers.push({ x: cellX(c), z: cellZ(c), r: 3, dmg: 0, left: LEGEND.ember.dur, next: 1e6 });
  expect(burnFor(20).ignited).toEqual([]);
  G.hero.embers[0].left -= 1;
  expect(burnFor(20).ignited.length).toBeGreaterThan(0);
});

test('save and hash carry the fire; a loaded game continues the same', () => {
  setup('clear');
  burnFor(8);
  expect(gFire.some((v) => v > 0)).toBe(true);
  const save = saveGame();
  const hash = stateHash();
  burnFor(10);
  const after = stateHash();
  expect(after).not.toBe(hash);
  loadGame(save);
  expect(stateHash()).toBe(hash);
  burnFor(10);
  expect(stateHash()).toBe(after);
});

/** Burning cells at word edges, row ends and the map's last cells, each in a patch of trees; digest of the outcome. */
function edgeScenario(burning: number[]): string {
  freshGame(true);
  G.rules = { ...G.rules, fireSpread: 'normal' };
  EV.clear();
  trees.length = 0;
  for (const b of burning) {
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        const c = b + dz * N + dx;
        if (c >= 0 && c < NN && Math.abs((c % N) - (b % N)) <= 2) gBlock[c] = CELL.tree;
      }
    }
    gFire[b] = 40;
  }
  const r = burnFor(8);
  const order = (a: number[]): number => a.reduce((h, c) => (Math.imul(h, 31) + c) >>> 0, 7);
  return `${r.ignited.length}/${r.felled.length}/${order(r.ignited)}/${order(r.felled)}/${stateHash()}`;
}

test('every map size has a cell count divisible by 4 (fire scan reads gFire as 32-bit words)', () => {
  for (const n of Object.values(MAP_SIZES)) expect((n * n) % 4).toBe(0);
});

/** Outcomes of the scan with the word skip, the sim wind and embers, same seed.
 *  Hashes repinned when stateHash began covering qt, rally, corpse fields and the wave queue (W-240), and G.wet
 *  (W-264), then gCut, gBlock, ecoT, time and sawmill trees (W-275), and G.snow in G_NUMS (W-315), when smoke clouds
 *  were removed, after the WC3 overhaul (runes, tech, streaks, boss phases), and when camp tiers spread over the
 *  camp band, when the non-default rules hash began covering the horde mode, when rubble was removed, and when
 *  camp tier and refill time joined the hash. Storage now pauses income in this over-capacity fixture. */
const GOLD = [
  '0/0/7/7/9efbbc12',
  '15/3/2973072993/18421348/ec0cb779',
  '23/0/2351909512/7/354c9e15',
  '15/1/2851089562/36120/190a5cf2',
];

test('burning cells at word edges, row ends and the last cells spread and fell as pinned', () => {
  const mid = (N >> 1) * N + (N >> 1);
  const cases: [string, number[]][] = [
    ['empty', []],
    ['word edges', [mid - (mid % 4), mid - (mid % 4) + 3, mid - (mid % 4) + 4]],
    ['row ends', [N * 5 - 1, N * 6, 2 * N + 3]],
    ['first and last cells', [0, 1, NN - 2, NN - 1]],
  ];
  const got = cases.map(([name, cells]) => `${name}:${edgeScenario(cells)}`);
  expect(got).toEqual(cases.map(([name], i) => `${name}:${GOLD[i]}`));
});

/** Burning ground cells 4 apart, each ringed by trees (cell offset -1 / 0 / +1 from `n % 4` = 1 / 2 / 3). */
function ringedBurners(): void {
  for (let z = 2; z < N - 1; z += 4) {
    for (let x = 2; x < N - 1; x += 4) {
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) gBlock[(z + dz) * N + x + dx] = CELL.tree;
      gBlock[z * N + x] = CELL.free;
      gFire[z * N + x] = 255;
    }
  }
}
const ringOffset = (n: number): number => (n % 4) - 2;

test('the wind pushes the fire: trees downwind of a burning cell light more often than upwind ones', () => {
  freshGame(true);
  G.rules = { ...G.rules, fireSpread: 'normal' };
  let t0 = 0;
  while (windAt(t0).amp < 0.8) t0 += 0.25;
  G.time = t0;
  ringedBurners();
  const r = burnFor(0.25);
  const w = windAt(G.time);
  let down = 0;
  let up = 0;
  for (const c of r.ignited) {
    const along = ringOffset(c % N) * Math.cos(w.dir) + ringOffset(Math.floor(c / N)) * Math.sin(w.dir);
    if (along > 0) down++;
    else up++;
  }
  expect(w.amp).toBeGreaterThan(0.7);
  expect(r.ignited.length).toBeGreaterThan(100);
  expect(down).toBeGreaterThan(up * (1 + FIRE.wind * w.amp * 0.5));
});
