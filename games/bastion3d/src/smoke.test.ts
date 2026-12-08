// Smoke clouds (smoke.ts): fire and burning buildings emit them, they drift and expire, the count is capped, they
// block sight (vision.ts) and survive save / load.
import { beforeEach, expect, test } from 'vitest';
import { BLD } from './buildings.ts';
import { BLD_RULES } from './data/building-rules.ts';
import { SMOKE_SIM } from './data/smoke.ts';
import { G } from './game-state.ts';
import { CELL, cellX, cellZ, gBlock, gFire, gLevel, HALF, N, NN } from './grid.ts';
import { loadGame, saveGame } from './save.ts';
import { SR, seedSim } from './sim-rng.ts';
import { gSmoke, SMK, smokeLoad, smokeReset, smokeStep, smokeVer } from './smoke.ts';
import { stateHash } from './state-hash.ts';
import { freshGame, runSim } from './test-fixtures.ts';
import { SOL, uSpawn } from './units.ts';
import { inSight, visionUpdate } from './vision.ts';

const DT = 0.05;
/** Replaces the clouds with one. */
const addCloud = (x: number, z: number, r: number, ttl: number): void =>
  smokeLoad({ x: Float64Array.of(x), z: Float64Array.of(z), r: Float64Array.of(r), ttl: Float64Array.of(ttl) });
/** A free cell near the map middle. */
function freeCell(): number {
  const mid = (N / 2) | 0;
  for (let r = 0; r < mid; r++) {
    for (let d = -r; d <= r; d++) {
      const c = (mid + d) * N + mid + r;
      if (gBlock[c] === CELL.free) return c;
    }
  }
  throw new Error('no free cell');
}

beforeEach(() => {
  freshGame(true);
});

test('a burning cell emits a cloud, no fire no cloud', () => {
  runSim(SMOKE_SIM.tick * 4);
  expect(SMK.n).toBe(0);
  const c = freeCell();
  gFire.fill(0);
  gFire[c] = 255;
  for (let i = 0; i < 400 && SMK.n === 0; i++) runSim(SMOKE_SIM.tick);
  expect(SMK.n).toBeGreaterThan(0);
  expect(Math.hypot(SMK.x[0] - cellX(c), SMK.z[0] - cellZ(c))).toBeLessThan(SMOKE_SIM.merge + 5);
});

test('a burning building emits a cloud', () => {
  const b = BLD.find((x) => x.alive);
  if (!b) throw new Error('no building');
  b.done = true;
  b.hp = b.mhp * BLD_RULES.ignite * 0.5;
  for (let i = 0; i < 40 && SMK.n === 0; i++) runSim(SMOKE_SIM.tick);
  expect(SMK.n).toBeGreaterThan(0);
  expect(Math.hypot(SMK.x[0] - b.x, SMK.z[0] - b.z)).toBeLessThan(SMOKE_SIM.merge + 20);
});

test('clouds drift, grow and expire', () => {
  addCloud(0, 0, SMOKE_SIM.r0, 1);
  smokeStep(DT * 10);
  expect(SMK.x[0]).toBeCloseTo(SMOKE_SIM.driftX * DT * 10);
  expect(SMK.r[0]).toBeGreaterThan(SMOKE_SIM.r0);
  smokeStep(1);
  expect(SMK.n).toBe(0);
});

test('the cloud count is capped', () => {
  gFire.fill(255);
  runSim(SMOKE_SIM.tick * 6);
  expect(SMK.n).toBe(SMOKE_SIM.cap);
});

test('smoke on the ray hides what lies behind it; the source inside a cloud still sees the near cells', () => {
  const c = freeCell();
  const x = cellX(c);
  const z = cellZ(c);
  for (let dz = -20; dz <= 20; dz++) {
    for (let dx = -20; dx <= 20; dx++) {
      const k = c + dz * N + dx;
      gBlock[k] = CELL.free;
      gLevel[k] = 0;
    }
  }
  const s = uSpawn('ranger', x, z);
  expect(s).toBeDefined();
  const sight = SOL[SOL.length - 1].def.sight;
  const tx = x + Math.min(sight * 0.8, 15);
  visionUpdate();
  expect(inSight(tx, z)).toBe(true);
  const ver = smokeVer;
  addCloud(x + (tx - x) / 2, z, SMOKE_SIM.rMax, 10);
  expect(smokeVer).toBeGreaterThan(ver);
  expect(gSmoke[Math.floor(z + HALF) * N + Math.floor(x + (tx - x) / 2 + HALF)]).toBe(1);
  visionUpdate();
  expect(inSight(tx, z)).toBe(false);
  expect(inSight(x + 1, z)).toBe(true);
});

test('clouds survive save / load with the same state hash', () => {
  const c = freeCell();
  gFire[c] = 255;
  for (let i = 0; i < 200 && SMK.n === 0; i++) runSim(SMOKE_SIM.tick);
  expect(SMK.n).toBeGreaterThan(0);
  const n = SMK.n;
  const h = stateHash();
  const s = saveGame();
  smokeReset();
  expect(SMK.n).toBe(0);
  loadGame(s);
  expect(SMK.n).toBe(n);
  expect(stateHash()).toBe(h);
});

/** Per-cell reference: clouds a plain gFire scan starts (merging within SMOKE_SIM.merge); leaves the RNG spent. */
function referenceClouds(): number[][] {
  const want: number[][] = [];
  for (let c = 0; c < NN; c++) {
    if (gFire[c] === 0 || SR.smoke() >= SMOKE_SIM.cell) continue;
    const x = cellX(c);
    const z = cellZ(c);
    if (!want.some((w) => (w[0] - x) ** 2 + (w[1] - z) ** 2 <= SMOKE_SIM.merge ** 2)) want.push([x, z]);
  }
  return want;
}

test('the word-wise fire scan emits the same clouds as a per-cell reference, at word edges and the map end', () => {
  const edges = [0, 1, 3, 4, 5, 7, 8, 9, 4 * N + 3, 4 * N + 4, (NN >> 1) + 2];
  const cells = [...edges, NN - 9, NN - 5, NN - 4, NN - 3, NN - 2, NN - 1];
  let emitted = 0;
  for (let seed = 1; seed <= 60; seed++) {
    freshGame(true);
    for (const b of BLD) b.hp = b.mhp;
    gFire.fill(0);
    for (const c of cells) gFire[c] = 255;
    smokeReset();
    G.time = SMOKE_SIM.tick * 10;
    seedSim(seed);
    const want = referenceClouds();
    const after = SR.smoke.state;
    seedSim(seed);
    smokeStep(DT);
    expect(SR.smoke.state).toBe(after);
    expect(SMK.n).toBe(want.length);
    expect(Array.from(SMK.x.slice(0, SMK.n))).toEqual(want.map((w) => w[0]));
    expect(Array.from(SMK.z.slice(0, SMK.n))).toEqual(want.map((w) => w[1]));
    emitted += want.length;
  }
  expect(emitted).toBeGreaterThan(20);
});
