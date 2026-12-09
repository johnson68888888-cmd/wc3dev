// Waves: sleeping groups at start, the wave clock, queued wave spawns from the map edges, boss arrival.

import { hypot, rng, TAU } from '@wc3dev/core';
import { DIRS4 } from '@wc3dev/rts/sim';
import { ANIM } from './anim-mode.ts';
import { bossSpawned } from './boss-state.ts';
import { BLOAT } from './data/bloat.ts';
import { CAMPS } from './data/camps.ts';
import { DORMANT, WAVE_DEF as W } from './data/game.ts';
import { BASE_SIZE } from './data/map.ts';
import { ELITE } from './data/night.ts';
import { RAM } from './data/ram.ts';
import { TRIAL_RULES } from './data/trials.ts';
import { ZRANK, ZTYPE } from './data/zombies.ts';
import { E, EV } from './events.ts';
import { fDist } from './flow.ts';
import { G, ruleOn } from './game-state.ts';
import { blockedAt, CAMP, CELL, cellIdx, cellX, cellZ, gBlock, gWide, HALF, MAP, N, NN } from './grid.ts';
import { queueElites } from './night.ts';
import { SR } from './sim-rng.ts';
import { inSideBand } from './wide-paths.ts';
import { zEmpower } from './zombie-power.ts';
import { MAXZ, Z, ZSTATE, zId, zSpawn } from './zombies.ts';

/** Zombies in wave k (difficulty applied). */
export function waveSize(k: number): number {
  return Math.round((k >= G.rules.waves ? W.size.final : W.size.base + W.size.perWave * k) * G.diff);
}

/** Hp factor of wave k's zombies. */
export function waveHp(k: number): number {
  return 1 + W.hpPerWave * (k - 1);
}

/** A zombie may appear on cell c: free, on a wide passage to the camp, reached by the flow field. */
const spawnable = (c: number): boolean =>
  gBlock[c] === CELL.free && gWide[c] === 1 && fDist[c] < Number.POSITIVE_INFINITY;

let discMask = new Uint8Array(0);

/** Marks (1) the cells whose centre lies within r of a camp centre; returns the module-scratch mask. */
function campDiscMask(r: number): Uint8Array {
  if (discMask.length < NN) discMask = new Uint8Array(NN);
  const m = discMask;
  m.fill(0, 0, NN);
  const rr = r * r;
  const k = Math.ceil(r) + 1;
  for (const camp of G.camps) {
    const cx = Math.floor(camp.x + HALF);
    const cz = Math.floor(camp.z + HALF);
    for (let iz = Math.max(0, cz - k); iz <= Math.min(N - 1, cz + k); iz++) {
      const dz = iz - HALF + 0.5 - camp.z;
      for (let ix = Math.max(0, cx - k); ix <= Math.min(N - 1, cx + k); ix++) {
        const dx = ix - HALF + 0.5 - camp.x;
        if (dx * dx + dz * dz < rr) m[iz * N + ix] = 1;
      }
    }
  }
  return m;
}

/** Spawnable cells whose centre is more than `near` m from the camp and within `far` of the map centre (square bound
 *  for off-centre spawns so far corners populate too), not marked in `skip`. */
export function freeCellsInRing(near: number, far: number, skip?: Uint8Array): number[] {
  const out: number[] = [];
  const n2 = near * near;
  const f2 = far * far;
  const centred = CAMP.x === 0 && CAMP.z === 0;
  for (let c = 0; c < NN; c++) {
    if (skip !== undefined && skip[c] === 1) continue;
    const x = cellX(c);
    const z = cellZ(c);
    const dx = x - CAMP.x;
    const dz = z - CAMP.z;
    const inBound = centred ? x * x + z * z < f2 : Math.abs(x) < far && Math.abs(z) < far;
    if (dx * dx + dz * dz > n2 && inBound && spawnable(c)) out.push(c);
  }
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
  const cand = freeCellsInRing(DORMANT.near, r1, campDiscMask(CAMPS.clear));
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
  const d = hypot(x - CAMP.x, z - CAMP.z);
  const cnt = Math.round((S.base + r() * S.rand + d * S.perMetre) * Math.sqrt(G.diff));
  let n = 0;
  for (let i = 0; i < cnt; i++) {
    const a = r() * TAU;
    const rr = Math.sqrt(r()) * DORMANT.radius;
    const px = x + Math.cos(a) * rr;
    const pz = z + Math.sin(a) * rr;
    if (blockedAt(px, pz) || fDist[cellIdx(px, pz)] === Number.POSITIVE_INFINITY) continue;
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
  const minCamp = 26;
  for (let c = 0; c < NN; c++) {
    if (!spawnable(c)) continue;
    const cx = cellX(c);
    const cz = cellZ(c);
    if (hypot(cx - CAMP.x, cz - CAMP.z) < minCamp) continue;
    for (let k = 0; k < 4; k++) if (inSideBand(k, c)) sideCells[k].push(c);
    if (Math.max(Math.abs(cx), Math.abs(cz)) > HALF - W.edge.far) far.push(c);
  }
  G.sideCells = sideCells.map((cells) => (cells.length ? cells : [...far]));
}

/** Warns before the next wave and starts it on time. */
export function waveClock(): void {
  if (G.wave >= G.rules.waves) return;
  const left = G.nextWave - G.time;
  if (left <= W.warnBefore && !G.warned) {
    G.warned = true;
    EV.emit(E.waveWarn, 0, 0, 0, G.wave + 1);
  }
  if (left > 0) return;
  G.wave++;
  G.warned = false;
  startWave(G.wave);
  G.nextWave = G.time + G.rules.waveGap * (ruleOn('rush') ? TRIAL_RULES.rush.mul : 1);
}

/** Runners' share of wave k: from their wave on, growing; a runner trial brings them from the first, more. */
export function runnerShare(k: number): number {
  const early = ruleOn('runners');
  if (k < W.runners.from && !early) return 0;
  return W.runners.base + W.runners.perWave * k + (early ? TRIAL_RULES.runners.add : 0);
}

/** Fat zombies' share of wave k. */
export function fatShare(k: number): number {
  return k >= W.fats.from ? W.fats.base + W.fats.perWave * k : 0;
}

function startWave(k: number): void {
  computeSideCells();
  const final = k >= G.rules.waves;
  const total = waveSize(k);
  const sides = final ? [0, 1, 2, 3] : k >= W.twoSidesFrom ? pickSides(2) : pickSides(1);
  const runnerF = runnerShare(k);
  const fatF = fatShare(k);
  const spread = final ? W.spread.final : W.spread.base + k * W.spread.perWave;
  for (let i = 0; i < total; i++) {
    const side = sides[i % sides.length];
    const u = SR.waves();
    const type = u < fatF ? 2 : u < fatF + runnerF ? 1 : 0;
    G.spawnQ.push({ side, type, t: G.time + (i / total) * spread, elite: 0, wave: k });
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

/** A wave walker of this id is a bloater (data/bloat.ts): an id hash decides, so no RNG stream shifts. */
export function bloatRoll(type: number, wave: number, id: number): boolean {
  return (
    type === ZTYPE.walker && wave >= BLOAT.from && ((Math.imul(id, 0x85ebca6b) >>> 8) & 0xffff) / 0x10000 < BLOAT.share
  );
}

/** A wave walker of this id that is no bloater is a ram (data/ram.ts): an id hash of its own decides. */
export function ramRoll(type: number, wave: number, id: number): boolean {
  return (
    type === ZTYPE.walker && wave >= RAM.from && ((Math.imul(id, 0xc2b2ae35) >>> 8) & 0xffff) / 0x10000 < RAM.share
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
  const queue = G.spawnQ;
  let used = 0;
  while (used < queue.length && queue[used].t <= G.time && Z.n < MAXZ) {
    const q = queue[used++];
    const cells = G.sideCells[q.side];
    if (!cells.length) continue;
    const c = cells[Math.floor(SR.waves() * cells.length)];
    const j = W.jitter;
    const i = zSpawn(q.type, cellX(c) + (SR.waves() - 0.5) * j, cellZ(c) + (SR.waves() - 0.5) * j, true, q.wave);
    if (i < 0) continue;
    zEmpower(i, waveHp(q.wave), 1, false);
    if (q.elite) makeElite(i, q.elite);
    else if (bloatRoll(q.type, q.wave, Z.id[i])) Z.rank[i] = ZRANK.bloat;
    else if (ramRoll(q.type, q.wave, Z.id[i])) {
      Z.rank[i] = ZRANK.ram;
      zEmpower(i, RAM.hp, RAM.sc, false);
    }
  }
  if (used) queue.splice(0, used);
  spawnBoss();
}

function spawnBoss(): void {
  if (!G.bossSpawnT || G.time < G.bossSpawnT || G.bossId >= 0 || Z.n >= MAXZ) return;
  let cells = G.sideCells[G.bossSide];
  for (let k = 1; !cells?.length && k < 4; k++) cells = G.sideCells[(G.bossSide + k) % 4];
  if (!cells?.length) return;
  G.bossSpawnT = 0;
  const c = cells[Math.floor(SR.waves() * cells.length)];
  const i = zSpawn(ZTYPE.boss, cellX(c), cellZ(c), true, G.rules.waves);
  G.bossId = zId(i);
  bossSpawned();
  EV.emit(E.bossSpawn, Z.x[i], 0, Z.z[i]);
}
