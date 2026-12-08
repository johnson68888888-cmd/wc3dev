// Burning zombies: damage in hits every BURN.tick s while the status runs, put out on flooded low ground, and spread
// to not-burning neighbours and to the trees beside them (data/status.ts BURN). Runs after zStatusStep, which already
// counted the timer down.
import { BURN } from './data/status.ts';
import { WEATHER_SIM } from './data/weather-sim.ts';
import { burnTicks, lightTree } from './fire-spread.ts';
import { G } from './game-state.ts';
import { CELL, cellIdx, gBlock, gFire, N } from './grid.ts';
import { groundY } from './heights.ts';
import { heroHit } from './legend.ts';
import { SR } from './sim-rng.ts';
import { zStatusAdd, zStatusStep } from './status.ts';
import { Z, ZSTATE, zEach } from './zombies.ts';

const {
  dps: DPS,
  dur: DUR,
  tick: TICK,
  atk: ATK,
  radius: RADIUS,
  douse: DOUSE,
  rainDouse: RAIN_DOUSE,
  treeLight: TREE_LIGHT,
} = BURN;
const { tree: TREE } = CELL;
const HIT = DPS * TICK;
const R2 = RADIUS * RADIUS;
/** Odds one burning zombie lights one neighbour in a tick: BURN.spread per s */
const SPREAD_PER_TICK = 1 - (1 - BURN.spread) ** TICK;

const lit = { x: 0, z: 0 };
function spreadVisit(i: number, d2: number): void {
  if (d2 > R2 || Z.burn[i] > 0 || Z.state[i] === ZSTATE.dying) return;
  if (SR.burn() < SPREAD_PER_TICK) zStatusAdd(i, 'burn', DUR);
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

/** An awake zombie's status step: every timer runs down, then burn deals and spreads. */
export function zStatusRun(i: number, dt: number): void {
  zStatusStep(i, dt);
  burnStep(i, dt);
}

/**
 * Burn on awake zombie i for a step of dt: when its timer crossed a multiple of BURN.tick, lights neighbours and hits.
 */
function burnStep(i: number, dt: number): void {
  const left = Z.burn[i];
  if (left === 0 || Z.state[i] === ZSTATE.dying) return;
  const before = left + dt;
  if (groundY(Z.x[i], Z.z[i]) < (G.map.weather === 'rain' ? RAIN_DOUSE : DOUSE)) {
    Z.burn[i] = 0;
    return;
  }
  if (left < 0) Z.burn[i] = 0;
  if (before < TICK || Math.floor(before / TICK) <= Math.floor(left / TICK)) return;
  lit.x = Z.x[i];
  lit.z = Z.z[i];
  zEach(lit.x, lit.z, RADIUS, spreadVisit);
  lightNearTree(lit.x, lit.z);
  heroHit(i, HIT, ATK);
}
