// Zombie scans over the soldiers (waking, targets) and camp guards' leash (data/camps.ts): chase intruders near the
// camp, else walk home and sleep. Every scan takes the zombie's index, not x / z / range: doubles passed to a call
// are boxed when V8 does not inline it, and these run for hundreds of zombies a step.

import { hypot } from '@wc3dev/core';
import { runnerTarget } from '../buildings/outposts.ts';
import { CAMPS } from '../data/camps.ts';
import { FATHER } from '../data/father.ts';
import { SPECIAL_STATS } from '../data/foe-stats.ts';
import { hostType } from '../data/legion.ts';
import { DOCTRINE_FX } from '../data/studies.ts';
import { ZOMBIE, ZRANK, ZTYPE } from '../data/zombies.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { CAN_HIT, HUMAN, hitRow } from '../sim/faction.ts';
import { G, zombieSee } from '../sim/game-state.ts';
import { SQ, solGather, solHits } from '../units/soldier-grid.ts';
import { SOL, type Soldier } from '../units/units.ts';
import { cellX, cellZ } from '../world/grid.ts';
import { guardNext } from './guard-flow.ts';
import { Z, ZSTATE, zBoss } from './zombies.ts';

/** guardLeash results, and the unit direction home it writes (module scratch: no allocation). */
export const GUARD = { chase: 0, slept: 1, home: 2, dx: 0, dz: 0 };

/** Camp guard i keeps or picks a target among the soldiers within CAMPS.leash of its camp (any of them, so shooters
 *  from afar get chased; CAMPS.alert.r while hit in the last CAMPS.alert.t s, so out-ranging the leash does not reset
 *  the camp); with none it heads home (GUARD.home, direction in GUARD.dx / dz) or, there and unhurt, falls asleep at
 *  full health (GUARD.slept). */
export function guardLeash(i: number): number {
  const c = G.camps[Z.camp[i] - 1];
  const hurt = G.time - Z.hitT[i] < CAMPS.alert.t;
  const r = hurt ? CAMPS.alert.r : CAMPS.leash;
  const tg = Z.tgt[i] >= 0 ? SOL[Z.tgt[i]] : null;
  if (!tg?.alive || unseen(tg) || (tg.x - c.x) ** 2 + (tg.z - c.z) ** 2 >= r * r) Z.tgt[i] = campIntruder(i, c, r);
  if (Z.tgt[i] >= 0) return GUARD.chase;
  const home = hypot(c.x - Z.x[i], c.z - Z.z[i]) < CAMPS.home;
  // the master of a great hall forgets an old wound once he is home; any other field boss waits for the assault
  if (c.hall && home && !hurt) delete c.provoked;
  if (home && !hurt && !(c.chief === Z.id[i] && c.provoked !== undefined)) {
    Z.state[i] = ZSTATE.dormant;
    Z.mode[i] = ANIM.idle;
    Z.hp[i] = Z.mhp[i];
    Z.vx[i] = 0;
    Z.vz[i] = 0;
    return GUARD.slept;
  }
  const next = home ? -1 : guardNext(i);
  const dx = next < 0 ? 0 : cellX(next) - Z.x[i];
  const dz = next < 0 ? 0 : cellZ(next) - Z.z[i];
  const d = hypot(dx, dz);
  GUARD.dx = d > 0 ? dx / d : 0;
  GUARD.dz = d > 0 ? dz / d : 0;
  return GUARD.home;
}

/** The hero, hidden by windwalk: guards neither pick nor keep it. */
const unseen = (s: Soldier): boolean => s.def.hero === true && G.hero.st.windwalk > 0;

/** Index in SOL of the living soldier nearest to zombie i among those within r m of camp c, or -1. */
export function campIntruder(i: number, c: { readonly x: number; readonly z: number }, r: number): number {
  const cx = c.x;
  const cz = c.z;
  SQ[0] = cx;
  SQ[1] = cz;
  SQ[2] = G.doctrines.shield ? Math.max(r, DOCTRINE_FX.shield.taunt) : r;
  const n = solGather();
  const hits = solHits();
  let best = -1;
  let bd = Number.POSITIVE_INFINITY;
  const row = hitRow(Z.f[i]);
  for (let q = 0; q < n; q++) {
    const k = hits[q];
    const s = SOL[k];
    if (!s.alive || unseen(s) || CAN_HIT[row + s.f] === 0) continue;
    if ((s.x - cx) ** 2 + (s.z - cz) ** 2 >= r * r) continue;
    const d = (s.x - Z.x[i]) ** 2 + (s.z - Z.z[i]) ** 2;
    if (d < bd || (d === bd && k < best)) {
      bd = d;
      best = k;
    }
  }
  return best;
}

/** A living soldier within ZOMBIE.wakeSoldier × zombieSee() of zombie i? */
export function soldierNear(i: number): boolean {
  const x = Z.x[i];
  const z = Z.z[i];
  const r = ZOMBIE.wakeSoldier * zombieSee();
  const rr = r * r;
  SQ[0] = x;
  SQ[1] = z;
  SQ[2] = r;
  const n = solGather();
  const hits = solHits();
  const row = hitRow(Z.f[i]);
  for (let q = 0; q < n; q++) {
    const s = SOL[hits[q]];
    if (!s.alive || CAN_HIT[row + s.f] === 0 || (s.def.hero && G.hero.st.windwalk > 0)) continue;
    if ((s.x - x) ** 2 + (s.z - z) ** 2 < rr) return true;
  }
  return false;
}

/** Remember the actual pulse, never a generic hit or some other slow. Keep scripted boss attacks intact. */
export function provokeDecay(i: number, duration: number): void {
  if (zBoss(i)) return;
  if (Z.decayUntil[i] <= G.time && Z.tgt[i] === -1) Z.think[i] = 0;
  Z.decayUntil[i] = G.time + duration;
}

/** A nearby soldier (including taunts) takes precedence. A marching Decay victim can also track the knight. */
export function nearestSoldier(i: number): number {
  if (Z.type[i] === ZTYPE.runner) {
    const target = runnerTarget(SOL, Z.f[i], Z.x[i], Z.z[i]);
    if (target >= 0) return target;
  }
  const slot = nearbySoldier(i);
  if (slot >= 0 || Z.decayUntil[i] <= G.time) return slot;
  const hero = SOL[G.hero.slot];
  return hero?.alive && hero.def.hero && !unseen(hero) && CAN_HIT[hitRow(Z.f[i]) + hero.f] ? hero.slot : -1;
}
export function tauntRange(s: Soldier): number {
  return G.doctrines.shield && s.f === HUMAN && s.def.key === 'guardsman'
    ? DOCTRINE_FX.shield.taunt
    : (s.def.taunt ?? 0);
}
function nearbySoldier(i: number): number {
  SQ[0] = Z.x[i];
  SQ[1] = Z.z[i];
  const r = sight(i);
  SQ[2] = G.doctrines.shield ? Math.max(DOCTRINE_FX.shield.taunt, r) : r;
  sees[0] = r;
  return closestFoe(i);
}
function sight(i: number): number {
  const host = hostType(Z.host[i]);
  if (host) return Math.max(host.sight + 0.001, ZOMBIE.solRange * zombieSee());
  return Z.rank[i] === ZRANK.spitter
    ? SPECIAL_STATS.spitter.range + 0.001
    : (Z.rank[i] === ZRANK.father ? FATHER.sight : ZOMBIE.solRange) * zombieSee();
}
/** How far the zombie of `closestFoe` sees, beside its place in `SQ`: no double crosses the call. */
const sees = new Float64Array(1);
function closestFoe(i: number): number {
  const x = SQ[0];
  const z = SQ[1];
  const n = solGather();
  const hits = solHits();
  let best = -1;
  const rr = sees[0] * sees[0];
  let bd = rr;
  const row = hitRow(Z.f[i]);
  for (let q = 0; q < n; q++) {
    const k = hits[q];
    const s = SOL[k];
    if (!s.alive || CAN_HIT[row + s.f] === 0 || (s.def.hero && G.hero.st.windwalk > 0)) continue;
    let d = (s.x - x) ** 2 + (s.z - z) ** 2;
    // a taunter in reach ranks before every other soldier (its score drops below 0)
    const tr = tauntRange(s);
    if (d <= tr * tr) d -= Math.max(rr, tr * tr);
    if (d < bd || (d === bd && k < best)) {
      bd = d;
      best = k;
    }
  }
  return best;
}
