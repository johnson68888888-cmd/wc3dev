// Burning zombies: damage in hits every BURN.tick s while the status runs, put out on flooded low ground, and spread
// to not-burning neighbours and to the trees beside them (data/status.ts BURN). Runs after zStatusStep, which already
// counted the timer down.

import { crossed } from '@wc3dev/core';
import { BLD } from '../buildings/buildings.ts';
import { BLD_RULES } from '../data/building-rules.ts';
import { BURN_PANIC } from '../data/burn-panic.ts';
import { BURN } from '../data/status.ts';
import { WEATHER_SIM } from '../data/weather-sim.ts';
import { WET_RULE } from '../data/wetness.ts';
import { bBurning, igniteBuilding } from '../fire/building-fire.ts';
import { burnTicks, lightTree } from '../fire/fire-spread.ts';
import { heroHit } from '../gear/legend.ts';
import { G } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import { CELL, cellIdx, gBld, gBlock, gFire, N } from '../world/grid.ts';
import { groundY } from '../world/heights.ts';
import { zStatusAdd, zStatusStep } from './status.ts';
import { MAXZ, Z, ZSTATE, zGather, zHits } from './zombies.ts';

const {
  dps: DPS,
  dur: DUR,
  tick: TICK,
  atk: ATK,
  radius: RADIUS,
  douse: DOUSE,
  rainDouse: RAIN_DOUSE,
  treeLight: TREE_LIGHT,
  bldHeat: BLD_HEAT,
  walk: WALK,
} = BURN;
const { tree: TREE, building: BUILDING, free: FREE } = CELL;
const HIT = DPS * TICK;
/** Odds one burning zombie lights one neighbour in a tick: BURN.spread per s */
const SPREAD_PER_TICK = 1 - (1 - BURN.spread) ** TICK;

// Applying the timer cannot issue another query. Visit the gathered slots in their original row order.
function spread(i: number): void {
  const n = zGather(Z.x[i], Z.z[i], RADIUS);
  const hits = zHits();
  for (let k = 0; k < n; k++) {
    const j = hits[k];
    if (Z.burn[j] > 0 || Z.state[j] === ZSTATE.dying) continue;
    if (SR.burn() < SPREAD_PER_TICK) zStatusAdd(j, 'burn', DUR);
  }
}

/**
 * Lights one standing tree in the 3x3 cells around (x, z): each is tried with BURN.treeLight × the weather's spread.
 */
function lightNearTree(x: number, z: number): void {
  const c = cellIdx(x, z);
  if (c < 0) return;
  const odds = TREE_LIGHT * WEATHER_SIM[G.map.weather].fireSpread;
  const cx = c % N;
  const cz = (c - cx) / N;
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      const nx = cx + dx;
      const nz = cz + dz;
      if (nx < 0 || nz < 0 || nx >= N || nz >= N) continue;
      const nc = nz * N + nx;
      if (gBlock[nc] !== TREE || gFire[nc] !== 0 || SR.burn() >= odds) continue;
      lightTree(nc, burnTicks());
      return;
    }
  }
}

/** Building ids already heated this tick (one building covers several of the 3x3 cells). */
const seen = new Int32Array(9);
let nSeen = 0;

/** Adds `heat` (× flammable) to the building on cell nc once per tick; it burns at igniteHeat. */
function heatBuilding(nc: number, heat: number): void {
  const b = BLD[gBld[nc]];
  const f = b?.st.flammable ?? 0;
  if (!b?.alive || !b.done || f <= 0 || bBurning(b)) return;
  for (let k = 0; k < nSeen; k++) if (seen[k] === b.id) return;
  seen[nSeen++] = b.id;
  b.heat += heat * f;
  if (b.heat >= BLD_RULES.igniteHeat) igniteBuilding(b);
}

/** Heats the flammable finished buildings in the 3x3 cells around (x, z); one that reaches igniteHeat catches fire. */
function heatNearBuildings(x: number, z: number): void {
  const c = cellIdx(x, z);
  if (c < 0) return;
  const heat = BLD_HEAT * WEATHER_SIM[G.map.weather].fireHeat * (1 - WET_RULE.heat * G.wet);
  nSeen = 0;
  const cx = c % N;
  const cz = (c - cx) / N;
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      const nx = cx + dx;
      const nz = cz + dz;
      if (nx >= 0 && nz >= 0 && nx < N && nz < N && gBlock[nz * N + nx] === BUILDING) heatBuilding(nz * N + nx, heat);
    }
  }
}

// Every walker crosses a ground-fire tick at once. Check the clock once per step.
export const groundFireTick = (dt: number): boolean => crossed(G.time, dt, TICK);
/** An awake zombie's status step: every timer runs down, then burn deals and spreads. */
export function zStatusRun(i: number, dt: number, tick = groundFireTick(dt)): void {
  zStatusStep(i, dt);
  if (Z.burn[i] !== 0) burnStep(i, dt);
  if (tick && Z.burn[i] === 0) walkIntoFire(i);
}

/** An awake not-burning zombie on a burning free ground cell (not flooded) catches fire, once per BURN.tick. */
function walkIntoFire(i: number): void {
  if (Z.state[i] === ZSTATE.dying) return;
  const x = Z.x[i];
  const z = Z.z[i];
  const c = cellIdx(x, z);
  if (c < 0 || gFire[c] === 0 || gBlock[c] !== FREE) return;
  if (groundY(x, z) < (G.map.weather === 'rain' ? RAIN_DOUSE : DOUSE)) return;
  if (SR.burn() < WALK) zStatusAdd(i, 'burn', DUR);
}

/**
 * Burn on awake zombie i for a step of dt: when its timer crossed a multiple of BURN.tick, lights neighbours and hits.
 */
function burnStep(i: number, dt: number): void {
  const left = Z.burn[i];
  if (Z.state[i] === ZSTATE.dying) return;
  const before = left + dt;
  if (groundY(Z.x[i], Z.z[i]) < (G.map.weather === 'rain' ? RAIN_DOUSE : DOUSE)) {
    Z.burn[i] = 0;
    return;
  }
  if (left < 0) Z.burn[i] = 0;
  if (before < TICK || Math.floor(before / TICK) <= Math.floor(left / TICK)) return;
  spread(i);
  lightNearTree(Z.x[i], Z.z[i]);
  heatNearBuildings(Z.x[i], Z.z[i]);
  heroHit(i, HIT, ATK, true);
}

// A panic rotation depends only on the row and time slot. Swaps and saves need no invalidation.
const slotAt = new Float64Array(MAXZ).fill(Number.NaN);
const cs = new Float64Array(MAXZ);
const sn = new Float64Array(MAXZ);

/** Turns a burning zombie's steer (st[0], st[1]) by a jitter hashed from (id, time slot) and scales it by spdMul:
 *  stateless, no RNG draw. A target already in reach is still attacked (seek set it); only the walk is shaken. */
export function zPanic(i: number, st: Float64Array): void {
  const slot = Math.floor(G.time / BURN_PANIC.period);
  if (slotAt[i] !== slot) {
    slotAt[i] = slot;
    const h0 = Math.imul((i + 1) ^ Math.imul(slot + 1, 0x9e3779b1), 0x85ebca6b);
    const h = h0 ^ (h0 >>> 13);
    const a = (((h >>> 0) / 4294967296) * 2 - 1) * BURN_PANIC.maxTurn;
    cs[i] = Math.cos(a) * BURN_PANIC.spdMul;
    sn[i] = Math.sin(a) * BURN_PANIC.spdMul;
  }
  const c = cs[i];
  const s = sn[i];
  const x = st[0];
  st[0] = x * c - st[1] * s;
  st[1] = x * s + st[1] * c;
}
