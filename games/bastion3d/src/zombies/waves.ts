// Waves: sleeping groups at start, the wave clock, queued wave spawns from the map edges, boss arrival.

import { playerDeputy } from '../ai/control-state.ts';
import { cancelWork } from '../ai/horde-economy.ts';
import { horde } from '../ai/horde-state.ts';
import { nestDoor } from '../boss/boss-lair.ts';
import { arriveFather, releaseRuinBosses, scheduleBoss, spawnBoss } from '../boss/boss-waves.ts';
import { inHell } from '../boss/hell.ts';
import { BLD } from '../buildings/buildings.ts';
import { BLOAT } from '../data/bloat.ts';
import { ENDLESS, HELL, WAVE_DEF as W } from '../data/game.ts';
import { RAM } from '../data/ram.ts';
import { cycleSeconds } from '../data/rules.ts';
import { TRIAL_RULES } from '../data/trials.ts';
import { waveTheme } from '../data/wave-themes.ts';
import { fieldRank, ZRANK, ZTYPE } from '../data/zombies.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { E, EV } from '../sim/events.ts';
import { G, ruleOn } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import { nightStep, queueElites } from '../weather/night.ts';
import { cellX, cellZ } from '../world/grid.ts';
import { tryBreaker } from './breaker.ts';
import { rallyChiefs } from './countermarch.ts';
import { trySpitter } from './spitter.ts';
import { WAVE_HOOK } from './squads.ts';
import { endlessCrowd } from './wave-growth.ts';
import { computeSideCells, spawnable } from './wave-sides.ts';
import { hardEscort, makeWitch } from './witch.ts';
import { makeElite } from './zombie-power.ts';
import { MAXZ, Z, ZSTATE, zSpawn } from './zombies.ts';

/** Zombies in wave k (difficulty applied). */
export function waveSize(k: number): number {
  return Math.round((k >= G.rules.waves ? W.size.final : W.size.base + W.size.perWave * k) * G.diff);
}

export { dormantGroups, freeCellsInRing, spawnDormant } from './dormant.ts';

/** Warns before the next wave and starts it on time. */
export function waveClock(): void {
  if (!G.rules.endless && G.wave >= G.rules.waves) return;
  if (G.rules.endless && G.spawnQ.length > ENDLESS.backlog * waveSize(HELL.waves)) return;
  const left = G.nextWave - G.time;
  if (left <= W.warnBefore && !G.warned && (!G.rules.dayCycle || !G.night || left <= 0)) {
    G.warned = true;
    WAVE_HOOK.prepare(G.wave + 1);
    EV.emit(E.waveWarn, 0, 0, 0, G.wave + 1);
  }
  if (left > 0) return;
  G.wave++;
  G.warned = false;
  startWave(G.wave);
  G.nextWave =
    G.time +
    (G.rules.dayCycle ? cycleSeconds(G.rules.dayCycle) : G.rules.waveGap * (ruleOn('rush') ? TRIAL_RULES.rush.mul : 1));
}

/** Runners' share of wave k: from their wave on, plus themed wave accent and runner trial. */
export function runnerShare(k: number): number {
  const early = ruleOn('runners');
  if (k < W.runners.from && !early) return 0;
  return (
    W.runners.base +
    W.runners.perWave * Math.min(k, G.rules.waves) +
    waveTheme(k, inHell()).runnerAdd +
    (early ? TRIAL_RULES.runners.add : 0)
  );
}

/** Fat zombies' share of wave k (with themed wave accent). */
export function fatShare(k: number): number {
  return k >= W.fats.from
    ? W.fats.base + W.fats.perWave * Math.min(k, G.rules.waves) + waveTheme(k, inHell()).fatAdd
    : 0;
}

function startWave(k: number): void {
  rallyChiefs(k);
  computeSideCells();
  const final = k === G.rules.waves;
  const total = waveSize(k);
  const plan = WAVE_HOOK.plan(k, final);
  const sides = plan ?? fixedSides(k, final);
  const spread =
    k >= G.rules.waves ? W.spread.final + endlessCrowd(k) * ENDLESS.extraSpread : W.spread.base + k * W.spread.perWave;
  const begin = G.spawnQ.length;
  queueWave(k, total, plan ? null : sides, spread);
  hardEscort(k, begin);
  const from = G.spawnQ.length;
  queueElites(k, plan ? WAVE_HOOK.mains() : sides, spread);
  if (plan) WAVE_HOOK.seal(from);
  if (final && !G.rules.endless) {
    finalAssault(k);
    G.finalSpawned = true;
  }
  scheduleBoss(k, plan ? (WAVE_HOOK.mains()[0] ?? -1) : -1, sides);
  G.spawnQ.sort((a, b) => a.t - b.t);
  announceWave(k, total, sides);
}

function announceWave(k: number, total: number, sides: readonly number[]): void {
  const mask = sides.reduce((m, s) => m | (1 << s), 0);
  const d = playerDeputy();
  if (d.on && d.level > 1) d.sides = mask;
  EV.emit(E.waveStart, total, 0, 0, k, mask);
}

/** The current wave already exists in the field and queue. Add each unstarted wave exactly once.
 *  Sort by progress within each wave so even the first batch includes the final wave's strongest troops. */
export function hellBreach(id: number): void {
  if (G.siege.ruin !== undefined) return;
  G.siege.ruin = id;
  G.bossSpawnT = 0;
  G.warned = false;
  const first = G.wave + 1;
  G.wave = HELL.waves;
  rallyChiefs(G.wave);
  computeSideCells();
  const sides = fixedSides(G.wave, true);
  for (const s of horde()?.sq ?? []) s.hold = false;
  const queue = G.spawnQ;
  for (let i = 0; i < queue.length; i++) {
    const q = queue[i];
    if (q.at === id) delete q.at;
    q.t = G.time + i / queue.length;
  }
  for (let k = first; k <= G.wave; k++) {
    queueWave(k, waveSize(k), sides, 1);
    queueElites(k, sides, 1);
  }
  if (!G.finalSpawned) {
    finalAssault(G.wave);
    G.finalSpawned = true;
    scheduleBoss(G.wave, sides[0], sides);
  }
  for (const q of queue) if (q.elite === ZRANK.father) q.t = G.time - 1;
  queue.sort((a, b) => a.t - b.t);
  for (const q of queue) q.t = G.time;
  nightStep();
  announceWave(G.wave, queue.length, sides);
  releaseRuinBosses();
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
  const r = horde()?.industry;
  if (r)
    for (const o of [...r.jobs])
      if (o.end > G.time) {
        const b = BLD[o.site];
        cancelWork(o.site, b.x, b.z);
      }
  let n = 0;
  for (let i = 0; i < Z.n; i++) {
    if (Z.state[i] !== ZSTATE.dormant || fieldRank(Z.rank[i])) continue;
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
  if (!releaseRuinBosses()) return;
  const queue = G.spawnQ;
  const limit = G.siege.ruin === undefined ? queue.length : Math.min(queue.length, HELL.breachPerStep);
  let used = 0;
  while (used < limit && queue[used].t <= G.time && Z.n < MAXZ) {
    const q = queue[used];
    if (q.elite === ZRANK.father) {
      if (!arriveFather(q.side)) break;
    } else spawnSoldier(q);
    used++;
  }
  if (used) queue.splice(0, used);
  spawnBoss();
}

function spawnSoldier(q: (typeof G.spawnQ)[number]): void {
  const at = spawnSpot(q);
  if (!at) return;
  const j = W.jitter;
  const i = zSpawn(q.type, at.x + (SR.waves() - 0.5) * j, at.z + (SR.waves() - 0.5) * j, true, q.wave);
  if (i < 0) return;
  if (q.sq) joinSquad(i, q.sq);
  if (q.elite === ZRANK.witch) makeWitch(i);
  else if (q.elite) makeElite(i, q.elite, q.at);
  else if (G.diff >= 1 && q.type === ZTYPE.fat && q.at === undefined) tryBreaker(i, q.wave);
  else if (q.at === undefined && trySpitter(i, q.wave)) return;
  else if (bloatRoll(q.type, q.wave, Z.id[i])) Z.rank[i] = ZRANK.bloat;
  else if (ramRoll(q.type, q.wave, Z.id[i], q.at)) makeElite(i, ZRANK.ram);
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
