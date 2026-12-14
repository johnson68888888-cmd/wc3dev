// Music threat sampling at the siege scale target: the old per-building zEach query vs the coarse-grid nearBase.
// Run: npx vitest bench --run games/bastion3d/src/audio/music-view.bench.ts
import { expect, test } from 'vitest';
import { BLD, placeBuilding } from '../buildings/buildings.ts';
import { MOOD } from '../data/music.ts';
import { siege } from '../dev/siege-fixture.ts';
import { HALF, N } from '../world/grid.ts';
import { Z, ZSTATE, zEach, zIndex } from '../zombies/zombies.ts';
import { NEAR_CELL, type NearResult, nearBase } from './music-mood.ts';

const seen = new Int32Array(Z.x.length);
let epoch = 0;
let oldNear = 0;
let oldWave = false;
const count = (i: number): void => {
  if (Z.state[i] !== ZSTATE.active || seen[i] === epoch) return;
  seen[i] = epoch;
  oldNear++;
};

function oldSample(): number {
  epoch++;
  oldNear = 0;
  let waveOn = false;
  for (let i = 0; i < Z.n; i++) if (Z.wave[i] > 0 && Z.state[i] !== ZSTATE.dying) waveOn = true;
  for (const b of BLD) {
    if (!b.alive || !b.done || b.def.wall) continue;
    zEach(b.x, b.z, MOOD.radius, count);
  }
  oldWave = waveOn;
  return oldNear;
}

const res: NearResult = { near: 0, waveOn: false };
const bx = new Float32Array(64);
const bz = new Float32Array(64);
let grid = new Uint8Array(0);
function newSample(): number {
  const cols = N / NEAR_CELL;
  if (grid.length !== cols * cols) grid = new Uint8Array(cols * cols);
  let nb = 0;
  for (const b of BLD) {
    if (!b.alive || !b.done || b.def.wall) continue;
    bx[nb] = b.x;
    bz[nb++] = b.z;
  }
  nearBase(grid, cols, HALF, MOOD.radius, bx, bz, nb, Z.x, Z.z, Z.state, Z.wave, Z.n, ZSTATE.active, ZSTATE.dying, res);
  return res.near;
}

test('threat sample, 3000 zombies and 40 buildings: grid scan beats per-building queries', async ({ bench }) => {
  siege();
  for (let k = 0; k < 35; k++) placeBuilding('tower', ((k % 7) - 3) * 9, (Math.floor(k / 7) - 2) * 9 + 20, true);
  zIndex();
  expect(BLD.filter((b) => b.alive && !b.def.wall).length).toBeGreaterThanOrEqual(30);
  expect(Math.abs(oldSample() - newSample())).toBeLessThan(Z.n / 20);
  expect(oldWave).toBe(res.waveOn);
  const oldMs = (await bench('old: zEach per building', oldSample).run({ time: 1500 })).latency.p50;
  const newMs = (await bench('new: grid stamp + one pass', newSample).run({ time: 1500 })).latency.p50;
  console.log(`music sample p50: old ${oldMs.toFixed(3)} ms, new ${newMs.toFixed(3)} ms`);
  expect(newMs).toBeLessThan(oldMs);
}, 60_000);
