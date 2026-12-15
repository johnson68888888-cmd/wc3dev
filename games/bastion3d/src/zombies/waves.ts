// Waves: sleeping groups at start, the wave clock, queued wave spawns from the map edges, boss arrival.

import { hypot, rng, TAU } from '@wc3dev/core';
import { playerDeputy } from '../ai/control-state.ts';
import { horde } from '../ai/horde-state.ts';
import { bossOut, lairDoor, nestDoor } from '../boss/boss-lair.ts';
import { BLOAT } from '../data/bloat.ts';
import { CAMPS } from '../data/camps.ts';
import { DORMANT, WAVE_DEF as W } from '../data/game.ts';
import { BASE_SIZE } from '../data/map.ts';
import { RAM } from '../data/ram.ts';
import { TRIAL_RULES } from '../data/trials.ts';
import { waveTheme } from '../data/wave-themes.ts';
import { ZRANK, ZTYPE } from '../data/zombies.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { E, EV } from '../sim/events.ts';
import { G, ruleOn } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import { queueElites } from '../weather/night.ts';
import { fDist } from '../world/flow.ts';
import { blockedAt, CAMP, cellIdx, cellX, cellZ, HALF, MAP, N, NN } from '../world/grid.ts';
import { WAVE_HOOK } from './squads.ts';
import { computeSideCells, spawnable } from './wave-sides.ts';
import { makeElite, waveHp, zEmpower } from './zombie-power.ts';
import { MAXZ, Z, ZSTATE, zSpawn } from './zombies.ts';

/** Zombies in wave k (difficulty applied). */
export function waveSize(k: number): number {
  return Math.round((k >= G.rules.waves ? W.size.final : W.size.base + W.size.perWave * k) * G.diff);
}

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
  for (const [x, z] of centers) {
    if (Z.n >= DORMANT.cap) break;
    n += spawnGroup(r, x, z);
  }
  return n;
}

function spawnGroup(r: () => number, x: number, z: number): number {
  const S = DORMANT.size;
  const d = hypot(x - CAMP.x, z - CAMP.z);
  const cnt = Math.round((S.base + r() * S.rand + d * S.perMetre) * Math.sqrt(G.diff));
  let n = 0;
  for (let i = 0; i < cnt && Z.n < DORMANT.cap; i++) {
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

/** Warns before the next wave and starts it on time. */
export function waveClock(): void {
  if (G.wave >= G.rules.waves) return;
  const left = G.nextWave - G.time;
  if (left <= W.warnBefore && !G.warned) {
    G.warned = true;
    WAVE_HOOK.prepare(G.wave + 1);
    EV.emit(E.waveWarn, 0, 0, 0, G.wave + 1);
  }
  if (left > 0) return;
  G.wave++;
  G.warned = false;
  startWave(G.wave);
  G.nextWave = G.time + G.rules.waveGap * (ruleOn('rush') ? TRIAL_RULES.rush.mul : 1);
}

/** Runners' share of wave k: from their wave on, plus themed wave accent and runner trial. */
export function runnerShare(k: number): number {
  const early = ruleOn('runners');
  if (k < W.runners.from && !early) return 0;
  return W.runners.base + W.runners.perWave * k + waveTheme(k).runnerAdd + (early ? TRIAL_RULES.runners.add : 0);
}

/** Fat zombies' share of wave k (with themed wave accent). */
export function fatShare(k: number): number {
  return k >= W.fats.from ? W.fats.base + W.fats.perWave * k + waveTheme(k).fatAdd : 0;
}

function startWave(k: number): void {
  computeSideCells();
  const final = k >= G.rules.waves;
  const total = waveSize(k);
  const plan = WAVE_HOOK.plan(k, final);
  const sides = plan ?? fixedSides(k, final);
  const spread = final ? W.spread.final : W.spread.base + k * W.spread.perWave;
  queueWave(k, total, plan ? null : sides, spread);
  const from = G.spawnQ.length;
  queueElites(k, plan ? WAVE_HOOK.mains() : sides, spread);
  if (plan) WAVE_HOOK.seal(from);
  G.spawnQ.sort((a, b) => a.t - b.t);
  if (final) finalWave(k, plan ? (WAVE_HOOK.mains()[0] ?? -1) : -1, sides);
  const mask = sides.reduce((m, s) => m | (1 << s), 0);
  const d = playerDeputy();
  if (d.on && d.level > 1) d.sides = mask;
  EV.emit(E.waveStart, total, 0, 0, k, mask);
}

/** Fixed waves: every open side on the final wave, two random ones from W.twoSidesFrom, else one. */
function fixedSides(k: number, final: boolean): number[] {
  const open = LAYER.doc?.waveSides ?? [0, 1, 2, 3];
  return final ? [...open] : k >= W.twoSidesFrom ? pickSides(2, open) : pickSides(1, open);
}

/** Queues wave k's zombies over `spread` s, round the fixed `sides`, or through the commander when null. */
function queueWave(k: number, total: number, sides: readonly number[] | null, spread: number): void {
  const runnerF = runnerShare(k);
  const fatF = fatShare(k);
  for (let i = 0; i < total; i++) {
    const u = SR.waves();
    const type = u < fatF ? 2 : u < fatF + runnerF ? 1 : 0;
    if (!sides) WAVE_HOOK.queue(i, total, type, spread, k);
    else G.spawnQ.push({ side: sides[i % sides.length], type, t: G.time + (i / total) * spread, elite: 0, wave: k });
  }
}

/** The final wave wakes every sleeper and brings the boss from `bossSide` (-1: a random side of the wave). */
function finalWave(k: number, bossSide: number, sides: readonly number[]): void {
  finalAssault(k);
  G.finalSpawned = true;
  G.bossSpawnT = G.time + W.bossDelay;
  G.bossSide = bossSide >= 0 ? bossSide : sides[Math.floor(SR.waves() * sides.length)];
}

/** A wave walker of this id is a bloater (data/bloat.ts): an id hash decides, so no RNG stream shifts. */
export function bloatRoll(type: number, wave: number, id: number): boolean {
  return (
    type === ZTYPE.walker && wave >= BLOAT.from && ((Math.imul(id, 0x85ebca6b) >>> 8) & 0xffff) / 0x10000 < BLOAT.share
  );
}

/** A wave walker of this id that is no bloater is a ram (data/ram.ts): an id hash of its own decides. */
export function ramRoll(type: number, wave: number, id: number, nest?: number): boolean {
  if (nest !== undefined) return false; // nests buy rams explicitly after 撞城
  return (
    type === ZTYPE.walker && wave >= RAM.from && ((Math.imul(id, 0xc2b2ae35) >>> 8) & 0xffff) / 0x10000 < RAM.share
  );
}

/** The final wave: every sleeping zombie on the map wakes at once, camp guards included (they leave their leash,
 *  zombie-step.ts), and all head for the camp. */
function finalAssault(k: number): void {
  let n = 0;
  for (let i = 0; i < Z.n; i++) {
    if (Z.state[i] !== ZSTATE.dormant) continue;
    Z.state[i] = ZSTATE.active;
    Z.wave[i] = k; // joins the final wave: the game is won only once these are dead too
    Z.mode[i] = ANIM.move;
    Z.think[i] = 0;
    Z.wakeT[i] = 0;
    n++;
  }
  EV.emit(E.finalAssault, 0, 0, 0, n);
}

/** n distinct random sides out of `open` (a hand-made map may close some). */
function pickSides(n: number, open: readonly number[]): number[] {
  const a = [...open];
  for (let i = a.length - 1; i > 0; i--) {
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
    const at = spawnSpot(q);
    if (!at) continue;
    const j = W.jitter;
    const i = zSpawn(q.type, at.x + (SR.waves() - 0.5) * j, at.z + (SR.waves() - 0.5) * j, true, q.wave);
    if (i < 0) continue;
    if (q.sq) joinSquad(i, q.sq);
    zEmpower(i, waveHp(q.wave), 1, false);
    if (q.elite) makeElite(i, q.elite);
    else if (bloatRoll(q.type, q.wave, Z.id[i])) Z.rank[i] = ZRANK.bloat;
    else if (ramRoll(q.type, q.wave, Z.id[i], q.at)) makeElite(i, ZRANK.ram);
  }
  if (used) queue.splice(0, used);
  spawnBoss();
}

const SPOT = { x: 0, z: 0 };
/** Where a queued zombie comes out: its nest's door (none once the nest fell), else a random cell of its side. */
function spawnSpot(q: (typeof G.spawnQ)[number]): { x: number; z: number } | null {
  if (q.at !== undefined) return nestDoor(q.at);
  const cells = G.sideCells[q.side];
  if (!cells.length) return null;
  const k = Math.floor(SR.waves() * cells.length);
  let c = cells[k];
  // A growing pool can occupy a wave cell between planning and spawn.
  if (horde()?.full) for (let j = 1; j < cells.length && !spawnable(c); j++) c = cells[(k + j) % cells.length];
  SPOT.x = cellX(c);
  SPOT.z = cellZ(c);
  return SPOT;
}

/** A queued zombie of a commander's squad joins it; the squad's wait counts from its last spawn. */
function joinSquad(i: number, sq: number): void {
  const h = horde();
  if (!h) return;
  Z.sq[i] = sq;
  const s = h.sq[sq - 1];
  if (s.nest === undefined || s.t < 0) s.t = G.time;
}

/** The boss comes out of its lair when one stands (boss-lair.ts), else from a cell of its side. */
function spawnBoss(): void {
  if (!G.bossSpawnT || G.time < G.bossSpawnT || G.bossId >= 0 || Z.n >= MAXZ) return;
  const lair = lairDoor();
  if (lair) {
    bossOut(lair.x, lair.z, false);
    return;
  }
  let cells = G.sideCells[G.bossSide];
  for (let k = 1; !cells?.length && k < 4; k++) cells = G.sideCells[(G.bossSide + k) % 4];
  if (!cells?.length) return;
  const c = cells[Math.floor(SR.waves() * cells.length)];
  bossOut(cellX(c), cellZ(c), false);
}
