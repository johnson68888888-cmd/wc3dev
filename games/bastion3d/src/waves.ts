// Waves: sleeping groups at start, the wave clock, queued wave spawns from the map edges, boss arrival.

import { hypot, rng, TAU } from '@wc3dev/core';
import { DIRS4 } from '@wc3dev/rts/sim';
import { ANIM } from './anim-mode.ts';
import { bossSpawned } from './boss-state.ts';
import { CAMPS } from './data/camps.ts';
import { DORMANT, WAVE_DEF as W, WAVE_GAP, WAVES } from './data/game.ts';
import { BASE_SIZE } from './data/map.ts';
import { ELITE } from './data/night.ts';
import { ZRANK, ZTYPE } from './data/zombies.ts';
import { E, EV } from './events.ts';
import { fDist } from './flow.ts';
import { G } from './game-state.ts';
import { blockedAt, CELL, cellX, cellZ, gBlock, HALF, MAP, NN } from './grid.ts';
import { queueElites } from './night.ts';
import { SR } from './sim-rng.ts';
import { MAXZ, Z, ZSTATE, zEmpower, zId, zSpawn } from './zombies.ts';

/** Zombies in wave k (difficulty applied). */
export function waveSize(k: number): number {
  return Math.round((k >= WAVES ? W.size.final : W.size.base + W.size.perWave * k) * G.diff);
}

/** Free cells reachable by the flow field whose centre satisfies pred. */
export function freeCellsWhere(pred: (x: number, z: number) => boolean): number[] {
  const out: number[] = [];
  for (let c = 0; c < NN; c++)
    if (gBlock[c] === CELL.free && fDist[c] < Number.POSITIVE_INFINITY && pred(cellX(c), cellZ(c))) out.push(c);
  return out;
}

/** Sleeping groups on a map of half-size `half`: DORMANT.groups scaled by the ring's area. */
export function dormantGroups(half: number): number {
  const ring = (h: number): number => (h - DORMANT.edge) ** 2 - DORMANT.near ** 2;
  return Math.round((DORMANT.groups * ring(half)) / ring(BASE_SIZE / 2));
}

/** Places the sleeping groups of a new game (fixed per map and difficulty, independent of the sim seed). */
export function spawnDormant(diff: number): number {
  const r = rng(MAP.seed + Math.floor(diff * 10));
  const r1 = HALF - DORMANT.edge;
  const cand = freeCellsWhere((x, z) => {
    const d = hypot(x, z);
    return d > DORMANT.near && d < r1 && !G.camps.some((c) => hypot(c.x - x, c.z - z) < CAMPS.clear);
  });
  const centers: [number, number][] = [];
  const groups = dormantGroups(HALF);
  for (let k = 0; k < DORMANT.tries && centers.length < groups; k++) {
    const c = cand[Math.floor(r() * cand.length)];
    if (c === undefined) break;
    const x = cellX(c);
    const z = cellZ(c);
    if (centers.some(([a, b]) => hypot(a - x, b - z) < DORMANT.spacing)) continue;
    centers.push([x, z]);
  }
  let n = 0;
  for (const [x, z] of centers) n += spawnGroup(r, x, z);
  return n;
}

function spawnGroup(r: () => number, x: number, z: number): number {
  const S = DORMANT.size;
  const d = hypot(x, z);
  const cnt = Math.round((S.base + r() * S.rand + d * S.perMetre) * Math.sqrt(G.diff));
  let n = 0;
  for (let i = 0; i < cnt; i++) {
    const a = r() * TAU;
    const rr = Math.sqrt(r()) * DORMANT.radius;
    const px = x + Math.cos(a) * rr;
    const pz = z + Math.sin(a) * rr;
    if (blockedAt(px, pz)) continue;
    const type =
      d > DORMANT.fatFrom && r() < DORMANT.fatChance
        ? ZTYPE.fat
        : r() < DORMANT.runnerChance
          ? ZTYPE.runner
          : ZTYPE.walker;
    zSpawn(type, px, pz, false);
    n++;
  }
  return n;
}

/** Spawn cells per map side, fixed when a wave starts (a band along each edge, else anywhere far out). */
function computeSideCells(): void {
  const sideCells: number[][] = DIRS4.map(() => []);
  const far: number[] = [];
  for (let c = 0; c < NN; c++) {
    if (gBlock[c] !== CELL.free || fDist[c] === Number.POSITIVE_INFINITY) continue;
    const x = cellX(c);
    const z = cellZ(c);
    for (let k = 0; k < 4; k++) if (inSideBand(k, x, z)) sideCells[k].push(c);
    if (Math.max(Math.abs(x), Math.abs(z)) > HALF - W.edge.far) far.push(c);
  }
  G.sideCells = sideCells.map((cells) => (cells.length ? cells : [...far]));
}

/** Map side k is the band beyond the edge in direction DIRS4[k]. */
function inSideBand(k: number, x: number, z: number): boolean {
  const [sx, sz] = DIRS4[k];
  const along = x * sx + z * sz;
  const e = W.edge;
  return along > HALF - e.inner && along < HALF - e.outer && Math.abs(x * sz - z * sx) < HALF - e.side;
}

/** Warns before the next wave and starts it on time. */
export function waveClock(): void {
  if (G.wave >= WAVES) return;
  const left = G.nextWave - G.time;
  if (left <= W.warnBefore && !G.warned) {
    G.warned = true;
    EV.emit(E.waveWarn, 0, 0, 0, G.wave + 1);
  }
  if (left > 0) return;
  G.wave++;
  G.warned = false;
  startWave(G.wave);
  G.nextWave = G.time + WAVE_GAP;
}

function startWave(k: number): void {
  computeSideCells();
  const final = k >= WAVES;
  const total = waveSize(k);
  const sides = final ? [0, 1, 2, 3] : k >= W.twoSidesFrom ? pickSides(2) : pickSides(1);
  const runnerF = k >= W.runners.from ? W.runners.base + W.runners.perWave * k : 0;
  const fatF = k >= W.fats.from ? W.fats.base + W.fats.perWave * k : 0;
  const spread = final ? W.spread.final : W.spread.base + k * W.spread.perWave;
  for (let i = 0; i < total; i++) {
    const side = sides[i % sides.length];
    const u = SR.waves();
    const type = u < fatF ? 2 : u < fatF + runnerF ? 1 : 0;
    G.spawnQ.push({ side, type, t: G.time + (i / total) * spread, elite: 0 });
  }
  queueElites(k, sides, spread);
  G.spawnQ.sort((a, b) => a.t - b.t);
  if (final) {
    finalAssault();
    G.finalSpawned = true;
    G.bossSpawnT = G.time + W.bossDelay;
    G.bossSide = sides[Math.floor(SR.waves() * 4)];
  }
  EV.emit(
    E.waveStart,
    total,
    0,
    0,
    k,
    sides.reduce((m, s) => m | (1 << s), 0),
  );
}

/** Zombie i becomes an elite of kind e (data/night.ts ELITE). */
function makeElite(i: number, e: number): void {
  const d = ELITE[e];
  if (!d) return;
  Z.rank[i] = e;
  zEmpower(i, d.hp, d.sc, true);
  if (e === ZRANK.champion) EV.emit(E.champion, Z.x[i], 0, Z.z[i]);
}

/** The final wave: every sleeping zombie on the map wakes at once, camp guards included (they leave their leash,
 *  zombie-step.ts), and all head for the camp. */
function finalAssault(): void {
  let n = 0;
  for (let i = 0; i < Z.n; i++) {
    if (Z.state[i] !== ZSTATE.dormant) continue;
    Z.state[i] = ZSTATE.active;
    Z.mode[i] = ANIM.move;
    Z.think[i] = 0;
    Z.wakeT[i] = 0;
    n++;
  }
  EV.emit(E.finalAssault, 0, 0, 0, n);
}

/** n distinct random sides. */
function pickSides(n: number): number[] {
  const a = [0, 1, 2, 3];
  for (let i = 3; i > 0; i--) {
    const j = Math.floor(SR.waves() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, n);
}

/** Spawns queued wave zombies whose time has come, then the boss when due; while the horde store is full they wait
 * (a dropped boss would make the game unwinnable: 噩梦 waves add up to more than MAXZ). */
export function spawnFromQueue(): void {
  while (G.spawnQ.length && G.spawnQ[0].t <= G.time && Z.n < MAXZ) {
    const q = G.spawnQ.shift() as (typeof G.spawnQ)[number];
    const cells = G.sideCells[q.side];
    if (!cells.length) continue;
    const c = cells[Math.floor(SR.waves() * cells.length)];
    const j = W.jitter;
    const i = zSpawn(q.type, cellX(c) + (SR.waves() - 0.5) * j, cellZ(c) + (SR.waves() - 0.5) * j, true, G.wave);
    if (q.elite && i >= 0) makeElite(i, q.elite);
  }
  if (!G.bossSpawnT || G.time < G.bossSpawnT || G.bossId >= 0 || Z.n >= MAXZ) return;
  G.bossSpawnT = 0;
  const cells = G.sideCells[G.bossSide];
  const c = cells[Math.floor(SR.waves() * cells.length)];
  const i = zSpawn(ZTYPE.boss, cellX(c), cellZ(c), true, WAVES);
  G.bossId = zId(i);
  bossSpawned();
  EV.emit(E.bossSpawn, Z.x[i], 0, Z.z[i]);
}
