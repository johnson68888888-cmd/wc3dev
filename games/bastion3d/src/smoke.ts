// Smoke clouds: burning cells and buildings emit clouds that drift, grow and fade. Grid cells under a cloud (gSmoke)
// block line of sight in vision.ts. Sim-side, deterministic and saved; smoke-view.ts draws the puffs.
import { crossed } from '@wc3dev/core';
import { BLD } from './buildings.ts';
import { BLD_RULES } from './data/building-rules.ts';
import { SMOKE_SIM } from './data/smoke.ts';
import { WET_RULE } from './data/wetness.ts';
import { G } from './game-state.ts';
import { gFire, gFireWords, HALF, N, NN } from './grid.ts';
import { SR } from './sim-rng.ts';
import { windAt } from './wind-sim.ts';

const { cap: CAP, tick: TICK, ttl: TTL, merge: MERGE, r0: R0, rMax: RMAX, grow: GROW } = SMOKE_SIM;

/** Live clouds in rows 0..n-1: centre, radius, seconds left. */
export const SMK = {
  n: 0,
  x: new Float64Array(CAP),
  z: new Float64Array(CAP),
  r: new Float64Array(CAP),
  ttl: new Float64Array(CAP),
};
/** 1 on every 1 m grid cell under a cloud (as of the last smoke tick). */
export let gSmoke = new Uint8Array(0);
/** Bumped whenever gSmoke changes; vision rebuilds its cached building layer on a new value. */
export let smokeVer = 0;
let masked = false;

/** Clears the clouds and sizes the mask for the map on the grid. */
export function smokeReset(): void {
  SMK.n = 0;
  if (gSmoke.length !== NN) gSmoke = new Uint8Array(NN);
  rasterize();
}

/** Renews the cloud within MERGE m of (x, z), else starts one while there is room. */
function emit(x: number, z: number): void {
  for (let i = 0; i < SMK.n; i++) {
    const dx = SMK.x[i] - x;
    const dz = SMK.z[i] - z;
    if (dx * dx + dz * dz <= MERGE * MERGE) {
      SMK.ttl[i] = TTL;
      return;
    }
  }
  if (SMK.n >= CAP) return;
  const i = SMK.n++;
  SMK.x[i] = x;
  SMK.z[i] = z;
  SMK.r[i] = R0;
  SMK.ttl[i] = TTL;
}

/** A cloud at (x, z) from outside the burning-cell emitters (a cremated corpse). */
export function smokeAt(x: number, z: number): void {
  emit(x, z);
}

function emitFireCell(c: number): void {
  if (gFire[c] === 0 || SR.smoke() >= SMOKE_SIM.cell) return;
  const x = c % N;
  emit(x + 0.5 - HALF, (c - x) / N + 0.5 - HALF);
}

/** Per-tick odds that a damaged building emits a cloud; wet ground thickens it. */
export const bldSmokeOdds = (): number => SMOKE_SIM.bld * (1 + WET_RULE.smoke * G.wet);

function emitAll(): void {
  for (let w = 0; w < gFireWords.length; w++) {
    if (gFireWords[w] === 0) continue;
    const c0 = w << 2;
    for (let c = c0; c < c0 + 4; c++) emitFireCell(c);
  }
  const bldOdds = bldSmokeOdds();
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    if (b.alive && b.done && b.hp < b.mhp * BLD_RULES.ignite && SR.smoke() < bldOdds) emit(b.x, b.z);
  }
}

/** Rebuilds gSmoke from the clouds. */
function rasterize(): void {
  if (masked) gSmoke.fill(0);
  for (let i = 0; i < SMK.n; i++) {
    const r = SMK.r[i];
    const x0 = Math.max(0, Math.floor(SMK.x[i] + HALF - r));
    const x1 = Math.min(N - 1, Math.floor(SMK.x[i] + HALF + r));
    const z0 = Math.max(0, Math.floor(SMK.z[i] + HALF - r));
    const z1 = Math.min(N - 1, Math.floor(SMK.z[i] + HALF + r));
    for (let iz = z0; iz <= z1; iz++) {
      for (let ix = x0; ix <= x1; ix++) {
        const dx = ix + 0.5 - HALF - SMK.x[i];
        const dz = iz + 0.5 - HALF - SMK.z[i];
        if (dx * dx + dz * dz <= r * r) gSmoke[iz * N + ix] = 1;
      }
    }
  }
  if (masked || SMK.n > 0) smokeVer++;
  masked = SMK.n > 0;
}

/** Per step: clouds drift downwind, grow and age (dead ones swap out); each time the clock crosses a multiple of the
 *  tick the burning sources emit and the sight mask is rebuilt. */
export function smokeStep(dt: number): void {
  const w = windAt(G.time);
  const step = SMOKE_SIM.drift * w.amp * dt;
  const dx = Math.cos(w.dir) * step;
  const dz = Math.sin(w.dir) * step;
  for (let i = SMK.n - 1; i >= 0; i--) {
    SMK.x[i] += dx;
    SMK.z[i] += dz;
    SMK.r[i] = Math.min(RMAX, SMK.r[i] + GROW * dt);
    SMK.ttl[i] -= dt;
    if (SMK.ttl[i] > 0) continue;
    const last = --SMK.n;
    SMK.x[i] = SMK.x[last];
    SMK.z[i] = SMK.z[last];
    SMK.r[i] = SMK.r[last];
    SMK.ttl[i] = SMK.ttl[last];
  }
  if (!crossed(G.time, dt, TICK)) return;
  emitAll();
  rasterize();
}

export interface SmokeSave {
  x: Float64Array;
  z: Float64Array;
  r: Float64Array;
  ttl: Float64Array;
}

export const smokeSave = (): SmokeSave => ({
  x: SMK.x.slice(0, SMK.n),
  z: SMK.z.slice(0, SMK.n),
  r: SMK.r.slice(0, SMK.n),
  ttl: SMK.ttl.slice(0, SMK.n),
});

/** Restores saved clouds; the map must be on the grid already (useMap). */
export function smokeLoad(s: SmokeSave): void {
  smokeReset();
  SMK.n = s.x.length;
  SMK.x.set(s.x);
  SMK.z.set(s.z);
  SMK.r.set(s.r);
  SMK.ttl.set(s.ttl);
  rasterize();
}
