// The crowned stag in a match: which skill he picks, what it hits and when, and his charge. A cast locks its place and
// direction when it starts; the thorns go on by themselves once they are out of the ground.
import { FURNACE } from '../data/caldera.ts';
import { SPELL_ATK } from '../data/damage.ts';
import { CROWN_STAG, LORD_RANK } from '../data/lords.ts';
import { HORN_RUSH, STAG_AI, STAG_CAST, STAG_CASTS, THORN_TIDE } from '../data/thornwood-skills.ts';
import { E, EV } from '../sim/events.ts';
import { canHit } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { inStasis, stasis } from '../sim/stasis.ts';
import { dazeSoldier, shoveSoldier, sunderSoldier } from '../units/ailments.ts';
import { SQ, solGather, solHits } from '../units/soldier-grid.ts';
import { armorCut, SOL, type Soldier, soldierArmor, uDamage } from '../units/units.ts';
import { losFree } from '../world/flow.ts';
import { Z, ZSTATE, zRowOf } from '../zombies/zombies.ts';
import { reachedAt, stagChoice, strikeHorde } from './pact.ts';
import type { StagState } from './stag-state.ts';

const REACH = THORN_TIDE.far;
/** Half the width of the lane his body needs. */
const SHOULDER = 1.2;
/** Seconds he takes to toss his crown at the end of a charge. */
export const RUSH_END = 0.5;

/** Seconds from the start of cast k to its strike, and to the end of his part in it. */
export const strikeAfter = (k: number): number =>
  k === STAG_CAST.rush ? HORN_RUSH.warn : CROWN_STAG.rate * FURNACE.contact;
export const castLength = (k: number): number =>
  k === STAG_CAST.rush ? HORN_RUSH.warn + HORN_RUSH.dash + RUSH_END : CROWN_STAG.rate;

const weight = (s: Soldier): number => (s.def.hero ? STAG_AI.hero : Math.max(1, s.def.pop));
/** Enemy population cast k would reach from (x, z) facing `yaw`. */
function crowdIn(k: number, c: StagState, yaw: number): number {
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  let sum = 0;
  for (let q = 0; q < foes; q++) {
    const s = FOES[q];
    const dx = s.x - c.x;
    const dz = s.z - c.z;
    if (reachedAt(k, dx * cos - dz * sin, dx * sin + dz * cos, HORN_RUSH.run) < Number.POSITIVE_INFINITY)
      sum += weight(s);
  }
  return sum;
}
/** The living enemies within `r` m of him: FOES 0..foes-1. */
const FOES: Soldier[] = [];
let foes = 0;
function gather(c: StagState, r: number): void {
  SQ[0] = c.x;
  SQ[1] = c.z;
  SQ[2] = r;
  const n = solGather();
  const hits = solHits();
  foes = 0;
  for (let q = 0; q < n; q++) {
    const s = SOL[hits[q]];
    if (s.alive && canHit(c.f, s.f) && (s.x - c.x) ** 2 + (s.z - c.z) ** 2 <= r * r) FOES[foes++] = s;
  }
}

/** The direction of the thickest knot of enemies a charge can reach; NaN when none is worth it. */
function rushYaw(c: StagState): number {
  let best: number = STAG_CASTS[STAG_CAST.rush].crowd - 1;
  let yaw = Number.NaN;
  for (let q = 0; q < foes; q++) {
    const s = FOES[q];
    const d = Math.hypot(s.x - c.x, s.z - c.z);
    if (d < STAG_AI.far || d > HORN_RUSH.chest + HORN_RUSH.run) continue;
    let sum = 0;
    for (let p = 0; p < foes; p++)
      if ((FOES[p].x - s.x) ** 2 + (FOES[p].z - s.z) ** 2 <= STAG_AI.knot ** 2) sum += weight(FOES[p]);
    if (sum <= best) continue;
    best = sum;
    yaw = Math.atan2(s.x - c.x, s.z - c.z);
  }
  return yaw;
}
/** How far he can run straight along `yaw` before trees, walls or a cliff stop him. */
function clearRun(c: StagState, yaw: number): number {
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  for (let run: number = HORN_RUSH.run; run >= STAG_AI.clear; run -= 1) {
    if (losFree(c.x, c.z, c.x + sin * (run + 1), c.z + cos * (run + 1), c.f, SHOULDER)) return run;
  }
  return 0;
}

function begin(c: StagState, k: number, yaw: number, run: number): void {
  c.cast = k;
  c.age = 0;
  c.wait[k] = STAG_CASTS[k].cooldown;
  c.struck.length = 0;
  Object.assign(c.marks[k], { x: c.x, z: c.z, yaw, at: G.time + strikeAfter(k), run });
  EV.emit(E.stagWarn, c.x, 0, c.z, 0, k);
}
/** Starts the best skill for the field in front of him, facing the soldier at (tx, tz); false when none is worth it. */
function choose(c: StagState, tx: number, tz: number): boolean {
  gather(c, REACH + 1);
  const { tide, bloom, rush } = STAG_CAST;
  const yaw = Math.atan2(tx - c.x, tz - c.z);
  const ready = (k: number): boolean => c.wait[k] <= 0;
  if (ready(bloom) && crowdIn(bloom, c, yaw) >= STAG_CASTS[bloom].crowd) begin(c, bloom, yaw, 0);
  else if (ready(tide) && crowdIn(tide, c, yaw) >= STAG_CASTS[tide].crowd && losFree(c.x, c.z, tx, tz, c.f))
    begin(c, tide, yaw, 0);
  else if (ready(rush)) {
    const to = rushYaw(c);
    const run = Number.isNaN(to) ? 0 : clearRun(c, to);
    if (run) begin(c, rush, to, run);
  }
  return c.cast >= 0;
}

/** Called while he chases the soldier at (tx, tz): starts a skill when one is ready and worth it. */
export function stagCast(tx: number, tz: number): boolean {
  const c = G.stag;
  if (!c?.alive || c.cast >= 0 || c.rest > 0 || G.step % STAG_AI.think) return false;
  if (c.ally !== -1) {
    const yaw = Math.atan2(tx - c.x, tz - c.z);
    if (!losFree(c.x, c.z, tx, tz, c.f, 0)) return false;
    const run = c.wait[STAG_CAST.rush] ? 0 : clearRun(c, yaw);
    const k = stagChoice(c, yaw, run);
    if (k < 0) return false;
    if (k === STAG_CAST.rush) c.broken.length = 0;
    begin(c, k, yaw, k === STAG_CAST.rush ? run : 0);
    return true;
  }
  return choose(c, tx, tz);
}

function hurt(c: StagState, k: number, s: Soldier, dx: number, dz: number, x: number): void {
  const def = STAG_CASTS[k];
  c.struck.push(s.id);
  // Like the heroes' skills: armour doesn't count, the kind of attack does.
  uDamage(s, (CROWN_STAG.dmg * def.mul) / armorCut(soldierArmor(s)), SPELL_ATK, c.f);
  if (!s.alive) return;
  if (def.daze) dazeSoldier(s, def.daze);
  if (def.sunder) sunderSoldier(s, def.sunder, def.sunderTime);
  if (!def.knock) return;
  const d = Math.hypot(dx, dz) || 1;
  if (k === STAG_CAST.bloom) {
    shoveSoldier(s, dx / d, dz / d, def.knock);
    return;
  }
  // A charge throws them off the lane to the side they stand on.
  const side = x < 0 ? -1 : 1;
  const yaw = c.marks[k].yaw;
  shoveSoldier(s, side * Math.cos(yaw), -side * Math.sin(yaw), def.knock);
}
/** Strikes everyone the cast reached between `from` and `to` seconds after its strike. */
function resolve(c: StagState, k: number, from: number, to: number): void {
  const m = c.marks[k];
  const sin = Math.sin(m.yaw);
  const cos = Math.cos(m.yaw);
  gather(c, REACH + 1);
  for (let q = 0; q < foes; q++) {
    const s = FOES[q];
    const dx = s.x - m.x;
    const dz = s.z - m.z;
    const x = dx * cos - dz * sin;
    const when = reachedAt(k, x, dx * sin + dz * cos, m.run);
    if (from < when && when <= to && !c.struck.includes(s.id)) hurt(c, k, s, dx, dz, x);
  }
}

function finish(c: StagState): void {
  c.cast = -1;
  c.rest = STAG_AI.recover;
}
/** Stunned or killed before the strike: the skill never comes out of the ground. */
function breakOff(c: StagState): void {
  if (c.age < strikeAfter(c.cast)) c.marks[c.cast].at = -100;
  finish(c);
}

function casterAlive(c: StagState, i: number): boolean {
  if (c.ally === -1) return i >= 0 && Z.state[i] !== ZSTATE.dying;
  const s = SOL[c.slot];
  return !!s?.alive && s.id === c.ally;
}

export function stagStep(c: StagState, dt: number): void {
  const i = c.ally === -1 ? zRowOf(c.wild, -1) : -1;
  const s = SOL[c.slot];
  c.alive = casterAlive(c, i);
  if (!c.alive) {
    if (c.cast >= 0) breakOff(c);
    return;
  }
  if (i < 0 && inStasis(stasis(), s)) return;
  c.x = i < 0 ? s.x : Z.x[i];
  c.z = i < 0 ? s.z : Z.z[i];
  c.rest = Math.max(0, c.rest - dt);
  for (let k = 0; k < c.wait.length; k++) c.wait[k] = Math.max(0, c.wait[k] - dt);
  if (c.cast < 0) return;
  if (i >= 0 && Z.stun[i] > 0) {
    breakOff(c);
    return;
  }
  progressCast(c, dt, i < 0);
}

function progressCast(c: StagState, dt: number, allied: boolean): void {
  const strike = strikeAfter(c.cast);
  // A hair before zero, so what stands at the very start of the area is struck too.
  const from = c.age <= strike ? -1e-6 : c.age - strike;
  c.age += dt;
  if (from < 0 && c.age > strike) EV.emit(E.stagStrike, c.x, 0, c.z, 0, c.cast);
  if (c.age > strike) {
    if (allied) strikeHorde(c, c.cast, from, c.age - strike);
    else resolve(c, c.cast, from, c.age - strike);
  }
  if (c.age >= castLength(c.cast)) finish(c);
}

/** Moves guardian row i along while his cast holds him: only the charge goes anywhere. Returns whether he casts. */
export function stagHeld(i: number): boolean {
  const c = G.stag;
  if (!c || c.cast < 0 || Z.rank[i] !== LORD_RANK.stag) return false;
  if (c.cast !== STAG_CAST.rush) return true;
  advanceRush(c);
  Z.x[i] = c.x;
  Z.z[i] = c.z;
  return true;
}

export function advanceRush(c: StagState): void {
  const m = c.marks[STAG_CAST.rush];
  const u = Math.min(1, Math.max(0, (c.age - HORN_RUSH.warn) / HORN_RUSH.dash));
  c.x = m.x + Math.sin(m.yaw) * m.run * u;
  c.z = m.z + Math.cos(m.yaw) * m.run * u;
}
