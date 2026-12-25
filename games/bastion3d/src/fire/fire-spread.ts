// Fire spread: burning ground (hero flare patches, legend embers) lights the standing trees next to it, a lit tree
// lights its neighbours, and a burnt-out tree is felled. Rain and snow slow the spread and shorten the burn; water
// slows it. A burning tree also throws embers downwind (fire-embers.ts).
import { crossed } from '@wc3dev/core';
import { FIRE } from '../data/fire.ts';
import { FIRE_NOISE } from '../data/fire-noise.ts';
import { LEGEND } from '../data/legend.ts';
import { FIRE_SPREAD_MUL } from '../data/rules.ts';
import { WEATHER_SIM } from '../data/weather-sim.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import { windAt } from '../weather/wind-sim.ts';
import { CELL, cellX, cellZ, fellTree, gBlock, gFire, gFireWords, N, NN } from '../world/grid.ts';
import { noiseAt } from '../zombies/noise.ts';
import { emberTarget, prepareEmbers } from './fire-embers.ts';

const { tree: TREE, free: FREE, water: WATER } = CELL;
/** Neighbour offsets (dx, dz) of a cell, 8 of them. */
const NB = [-1, -1, 0, -1, 1, -1, -1, 0, 1, 0, -1, 1, 0, 1, 1, 1] as const;
/** Fire ticks a lit ground cell (flare patch, burning building) keeps burning after it was last lit. */
export const GROUND_TICKS = Math.max(1, Math.round(FIRE.ground / FIRE.tick));

/** Odds × for a tree with k water cells among its 8 neighbours: waterDamp^k, never below waterMin. */
const WATER_MUL = Array.from({ length: 9 }, (_, k) => Math.max(FIRE.waterMin, FIRE.waterDamp ** k));

/** Number of water cells among the 8 neighbours of cell (x, z). */
function waterAround(x: number, z: number): number {
  let n = 0;
  for (let k = 0; k < NB.length; k += 2) {
    const nx = x + NB[k];
    const nz = z + NB[k + 1];
    if (nx >= 0 && nz >= 0 && nx < N && nz < N) n += +(gBlock[nz * N + nx] === WATER);
  }
  return n;
}

/** Per neighbour of NB: odds × for the wind of this tick (downwind > 1, upwind < 1, never below 0). */
const windMul = new Float64Array(NB.length / 2).fill(1);

/** Cells lit this tick (they start spreading next tick) and trees burnt out this tick; grown to the map once. */
let fresh = new Uint8Array(0);
let lit = new Int32Array(0);
let out = new Int32Array(0);

type BurningPatch = { x: number; z: number; r: number; left: number };

/** Calls `fn` for each hero patch (flare, legend ember) burning now. */
export function eachBurningPatch(fn: (p: BurningPatch) => void): void {
  const h = G.hero;
  for (let k = 0; k < h.zones.length; k++) if (h.zones[k].left > 0) fn(h.zones[k]);
  for (let k = 0; k < h.embers.length; k++) {
    const e = h.embers[k];
    if (e.left > 0 && e.left < LEGEND.ember.dur) fn(e); // an ember patch burns only once its first tick has run
  }
}

const seedPatch = (p: BurningPatch): void => lightGround(p.x, p.z, p.r);

/** Burning ground: every free cell whose centre lies in a patch that is still burning keeps burning. */
const seedGround = (): void => eachBurningPatch(seedPatch);

/** Every free cell whose centre lies within r m of (x, z) burns at least GROUND_TICKS more fire ticks. */
export function lightGround(x: number, z: number, r: number, ticks = GROUND_TICKS, controlled = false): void {
  const half = N / 2;
  const x0 = Math.max(0, Math.floor(x + half - r));
  const x1 = Math.min(N - 1, Math.floor(x + half + r));
  const z0 = Math.max(0, Math.floor(z + half - r));
  const z1 = Math.min(N - 1, Math.floor(z + half + r));
  const rr = r * r;
  for (let iz = z0; iz <= z1; iz++) {
    for (let ix = x0; ix <= x1; ix++) {
      const c = iz * N + ix;
      const dx = ix - half + 0.5 - x;
      const dz = iz - half + 0.5 - z;
      if (gBlock[c] !== FREE || dx * dx + dz * dz > rr) continue;
      if (!controlled) delete G.contained[c];
      else if (!gFire[c]) G.contained[c] = true;
      gFire[c] = Math.max(gFire[c], ticks);
    }
  }
}

/** Lights tree cell c for `ticks` fire ticks. */
export function lightTree(c: number, ticks: number): void {
  gFire[c] = ticks;
  EV.emit(E.treeIgnited, cellX(c), 0, cellZ(c), ticks * FIRE.tick, c);
}

/** Fire ticks a tree burns under the current weather. */
export const burnTicks = (): number =>
  Math.min(255, Math.max(1, Math.round((FIRE.burn / FIRE.tick) * WEATHER_SIM[G.map.weather].fireBurn)));

function ignite(c: number, ticks: number, n: number): number {
  lightTree(c, ticks);
  fresh[c] = 1;
  lit[n] = c;
  return n + 1;
}

/** Sets windMul from the sim wind at the current time. */
function setWind(): void {
  const w = windAt(G.time);
  const wx = Math.cos(w.dir);
  const wz = Math.sin(w.dir);
  for (let k = 0; k < NB.length; k += 2) {
    const cos = (NB[k] * wx + NB[k + 1] * wz) / Math.hypot(NB[k], NB[k + 1]);
    windMul[k >> 1] = Math.max(0, 1 + FIRE.wind * w.amp * cos);
  }
}

/** Burning cell c tries each standing, not yet burning tree among its 8 neighbours; returns the new lit count. */
function spreadFrom(c: number, odds: number, ticks: number, n: number): number {
  if (odds <= 0) return n;
  const x = c % N;
  const z = (c - x) / N;
  let lit1 = n;
  for (let k = 0; k < NB.length; k += 2) {
    const nx = x + NB[k];
    const nz = z + NB[k + 1];
    if (nx < 0 || nz < 0 || nx >= N || nz >= N) continue;
    const nc = nz * N + nx;
    if (gBlock[nc] !== TREE || gFire[nc] !== 0) continue;
    if (SR.fire() < odds * windMul[k >> 1] * WATER_MUL[waterAround(nx, nz)]) lit1 = ignite(nc, ticks, lit1);
  }
  if (gBlock[c] !== TREE) return lit1;
  const t = emberTarget(c);
  if (t >= 0 && SR.fire() < WATER_MUL[waterAround(t % N, (t / N) | 0)]) lit1 = ignite(t, ticks, lit1);
  return lit1;
}

/** Counts burning cell c down one tick (two for ground beside water); true when a tree burnt out. */
function burnDown(c: number): boolean {
  const tree = gBlock[c] === TREE;
  const dec = !tree && waterAround(c % N, (c / N) | 0) > 0 ? 2 : 1;
  gFire[c] = Math.max(0, gFire[c] - dec);
  if (!gFire[c] && G.contained[c]) delete G.contained[c];
  return tree && gFire[c] === 0;
}

/** Cells lit / burnt out by the last scan. */
let scanLit = 0;
let scanOut = 0;
/** Whether the last scan met any fire. */
let scanFire = false;

/** The first word with fire in it from `w` on. Most of the map never burns: 16 cells at a time. */
function nextFire(from: number): number {
  const words = gFireWords;
  let w = from;
  while (w + 3 < words.length && (words[w] | words[w + 1] | words[w + 2] | words[w + 3]) === 0) w += 4;
  while (w < words.length && words[w] === 0) w++;
  return w;
}

/** Visits the burning cells in index order, skipping 4-cell words that are all zero. Cells lit during the scan are
 *  `fresh` and skipped, so a word read as zero never needs a revisit. */
function scanBurning(odds: number, ticks: number): void {
  let nLit = 0;
  let nOut = 0;
  scanFire = false;
  for (let w = nextFire(0); w < gFireWords.length; w = nextFire(w + 1)) {
    scanFire = true;
    for (let c = w << 2; c < (w << 2) + 4; c++) {
      if (gFire[c] === 0 || fresh[c] === 1) continue;
      if (!G.contained[c]) nLit = spreadFrom(c, odds, ticks, nLit);
      if (burnDown(c)) out[nOut++] = c;
    }
  }
  scanLit = nLit;
  scanOut = nOut;
}

/** Hash of (tick, word) as a u32: a stateless draw, so the crackle never shifts the SR.fire stream the spread uses. */
function crackleDraw(tick: number, w: number): number {
  let h = Math.imul(tick, 0x9e3779b1) ^ Math.imul(w + 1, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return (h ^ (h >>> 15)) >>> 0;
}
const CRACKLE_ODDS = FIRE_NOISE.odds * 2 ** 32;

/** Crackle: up to FIRE_NOISE.maxPerTick burning words (scanned from a start that moves each tick) each make noise at
 *  their first burning cell with chance FIRE_NOISE.odds. */
function fireNoise(): void {
  const words = gFireWords.length;
  const tick = Math.floor(G.time / FIRE.tick);
  const start = (tick * 7919) % words;
  let made = 0;
  for (let k = 0; k < words && made < FIRE_NOISE.maxPerTick; k++) {
    const w = (start + k) % words;
    if (gFireWords[w] === 0 || crackleDraw(tick, w) >= CRACKLE_ODDS) continue;
    let c = w << 2;
    while (gFire[c] === 0) c++;
    noiseAt(cellX(c), cellZ(c), FIRE_NOISE.loud);
    made++;
  }
}

/** One fire tick: seed the ground, let each burning cell try its standing neighbours, count timers down, fell. */
function fireTick(): void {
  if (fresh.length < NN) {
    fresh = new Uint8Array(NN);
    lit = new Int32Array(NN);
    out = new Int32Array(NN);
  }
  seedGround();
  setWind();
  prepareEmbers();
  const W = WEATHER_SIM[G.map.weather];
  const odds = FIRE.spread * FIRE.tick * W.fireSpread * FIRE_SPREAD_MUL[G.rules.fireSpread];
  const ticks = burnTicks();
  scanBurning(odds, ticks);
  for (let i = 0; i < scanLit; i++) fresh[lit[i]] = 0;
  for (let i = 0; i < scanOut; i++) fellTree(out[i], (out[i] * 2.399963) % (Math.PI * 2), true);
  if (scanFire) fireNoise();
}

/** Whether this step crosses a multiple of FIRE.tick. */
export const crossesFireTick = (dt: number): boolean => crossed(G.time, dt, FIRE.tick);

/** Per step: runs a fire tick each time the clock crosses a multiple of FIRE.tick. */
export function fireStep(dt: number): void {
  if (crossesFireTick(dt)) fireTick();
}
