// Unit orders: group orders in formation, stop / hold, attack one zombie, each soldier's Shift order queue, and the
// guard post of a stop / hold soldier (leash back after a chase, WC3 flee to a building and rest when hurt).

import { hypot } from '@wc3dev/core';
import {
  type HaltOrder,
  ORDER_RULES,
  type OrderKind,
  orderArrived,
  setOrder,
  setTarget,
  type UnitOrder,
} from '@wc3dev/rts/sim';
import { BLD } from '../buildings/buildings.ts';
import { SOLDIER } from '../data/units.ts';
import { siteApproach } from '../scenario/site-approach.ts';
import { isAlly } from '../sim/faction.ts';
import { G, soldierSpd } from '../sim/game-state.ts';
import { losFree, nearestFree, type Path } from '../world/flow.ts';
import { blockedAt, CELL, cellIdx, cellX, cellZ, gBlock } from '../world/grid.ts';
import { formationSlots } from './formation-slots.ts';
import { type Soldier, TASK, uGo, uPath } from './units.ts';

// module constants for the per-soldier step (docs/rules/performance.md)
const { post: POST, fight: FIGHT, back: BACK, flee: FLEE, rest: REST } = TASK;

/** Stop or hold position: stand where they are, drop the path, the target and the queue. */
export function uHalt(units: Iterable<Soldier>, kind: HaltOrder): void {
  for (const s of units) {
    if (!s.alive) continue;
    setOrder(s.order, kind, s.x, s.z, s.x, s.z);
    s.path = null;
    s.tid = -1;
    s.qn = 0;
    s.enter = -1;
    if (s.def.hero) G.hero.pickId = 0;
    uSettle(s);
  }
}

/** Soldier s stands guard where it is now (a halt, or an order that ended in standing). */
export function uSettle(s: Soldier): void {
  s.postX = s.x;
  s.postZ = s.z;
  s.task = POST;
}

/** s walks back to its post or to a refuge, ignoring zombies on the way. */
export const uHeading = (s: Soldier): boolean => s.task === BACK || s.task === FLEE;
/** s stands at its post or fights near it (not heading somewhere, not resting). */
export const uOnPost = (s: Soldier): boolean => s.task === POST || s.task === FIGHT;

/** A stop / hold soldier, each step before targeting: drops a chase past the leash, walks back once its fight that
 *  took it off its post is over, flees when hurt (stop only), heals while resting, then walks back. Pushed off its
 *  post without a fight, it stays (WC3). */
export function uGuard(s: Soldier, dt: number): void {
  if (s.task === POST && s.tid === -1 && !(s.def.flee && s.hp < s.def.flee * s.def.hp)) return;
  guardSlow(s, dt);
}

function guardSlow(s: Soldier, dt: number): void {
  const task = s.task;
  if (task === REST) rest(s, dt);
  if (task === REST || task === FLEE) return;
  const d = s.def;
  if (s.order.kind === 'stop' && d.flee && s.hp < d.flee * d.hp && flee(s)) return;
  if (task === BACK) return;
  const dx = s.x - s.postX;
  const dz = s.z - s.postZ;
  const d2 = dx * dx + dz * dz;
  const tol2 = SOLDIER.postTol * SOLDIER.postTol;
  if (s.tid !== -1) {
    if (d2 > SOLDIER.leash * SOLDIER.leash) goBack(s);
    else if (d2 > tol2) s.task = FIGHT;
  } else if (task === FIGHT) {
    if (d2 > tol2) goBack(s);
    else s.task = POST;
  }
}

function goBack(s: Soldier): void {
  s.tid = -1;
  s.task = BACK;
  uPath(s, s.postX, s.postZ);
  if (!s.path) uSettle(s);
}

/** Starts walking to the nearest building that is not a wall; false when there is none. */
function flee(s: Soldier): boolean {
  let best = -1;
  let bd = Number.POSITIVE_INFINITY;
  for (let k = 0; k < BLD.length; k++) {
    const b = BLD[k];
    if (!b.alive || !b.done || b.def.wall || !isAlly(s.f, b.f)) continue;
    const d2 = (b.x - s.x) ** 2 + (b.z - s.z) ** 2;
    if (d2 < bd) {
      bd = d2;
      best = k;
    }
  }
  if (best < 0) return false;
  s.tid = -1;
  s.task = FLEE;
  uPath(s, BLD[best].x, BLD[best].z);
  if (!s.path) s.task = REST;
  return true;
}

/** Hp per s soldier s regains resting at a refuge (0 when it is not resting or cannot be healed). */
export const restHps = (s: Soldier): number => (s.task === REST ? s.def.hp * SOLDIER.restHeal : 0);

function rest(s: Soldier, dt: number): void {
  const full = s.def.hp;
  s.hp = Math.min(full, s.hp + restHps(s) * dt);
  if (s.hp >= full * SOLDIER.restUntil) goBack(s);
}

/** s walked its path to the end: back at its post, at its refuge (rests), or at its order point. */
export function uArrived(s: Soldier): void {
  if (s.task === FLEE) s.task = REST;
  else if (s.task !== BACK && orderArrived(s.order)) uGo(s);
  else uSettle(s);
}

const MAX_STUCK_REPATHS = 3;
let stuckRepaths = 0;

/** Resets the per-step stuck-repath budget at the start of every sim step (keeps save/replay 100% deterministic). */
export function uStuckReset(): void {
  stuckRepaths = 0;
}

/** Re-paths to the same goal (order point, post or refuge) after SOLDIER.stuckT s of barely moving. */
export function uStuckCheck(s: Soldier, dt: number, moved: number): void {
  s.stuck = moved >= s.def.spd * soldierSpd() * dt * SOLDIER.stuckFrac ? 0 : s.stuck + dt;
  if (s.stuck <= SOLDIER.stuckT || stuckRepaths >= MAX_STUCK_REPATHS) return;
  stuckRepaths++;
  if (s.task === BACK) goBack(s);
  else if (s.task !== FLEE || !flee(s)) uGo(s);
}

type GroupPath = { sx: number; sz: number; path: Path };
const GROUP_R2 = 12 * 12;

/** Reuses a cluster leader's A* path (or direct LOS line) so 40-unit group orders run ~1 A* instead of 40. */
function sharePath(s: Soldier, tx: number, tz: number, leaders: readonly GroupPath[]): boolean {
  if (losFree(s.x, s.z, tx, tz, s.f)) {
    s.path = [[tx, tz]];
    s.pi = 0;
    s.stuck = 0;
    return true;
  }
  for (let i = 0; i < leaders.length; i++) {
    const L = leaders[i] as GroupPath;
    if ((s.x - L.sx) ** 2 + (s.z - L.sz) ** 2 > GROUP_R2) continue;
    const p = L.path;
    const w0 = p[0] as [number, number];
    const prev = p[p.length - 2] as [number, number];
    if (!losFree(s.x, s.z, w0[0], w0[1], s.f) || !losFree(prev[0], prev[1], tx, tz, s.f)) continue;
    const copy = p.slice();
    copy[copy.length - 1] = [tx, tz];
    s.path = copy;
    s.pi = 0;
    s.stuck = 0;
    return true;
  }
  return false;
}

/** Soldier s walks to its own goal (tx, tz) on a point order; a patrol runs between there and where s stands. */
function goTo(s: Soldier, kind: OrderKind, tx: number, tz: number, leaders?: GroupPath[]): void {
  setOrder(s.order, kind, tx, tz, s.x, s.z);
  if (!leaders || !sharePath(s, tx, tz, leaders)) {
    uGo(s);
    if (leaders && s.path && s.path.length >= 2) leaders.push({ sx: s.x, sz: s.z, path: s.path });
  }
  s.tid = -1;
  s.task = POST;
  s.enter = -1;
  if (s.def.hero) G.hero.pickId = 0;
}

/** One enemy. Positive ids identify zombies, -1 is empty, -2 minus a building id identifies a structure. */
function aimAt(s: Soldier, target: number): void {
  setTarget(s.order, target);
  s.tid = -1;
  s.order.x = s.order.z = Number.POSITIVE_INFINITY;
  s.path = null;
  s.task = POST;
  s.enter = -1;
  if (s.def.hero) G.hero.pickId = 0;
}

/** The order s carries out last: its newest queued one, else its current one if it ends (null: it never ends). */
const lastOrder = (s: Soldier): UnitOrder | null =>
  s.qn ? (s.queue[s.qn - 1] as UnitOrder) : ORDER_RULES[s.order.kind].ends ? s.order : null;
/** Where s will stand when its queue runs out (a target order's point is unknown: where s stands now). */
const endX = (s: Soldier): number => {
  const o = lastOrder(s);
  return o && Number.isFinite(o.x) ? o.x : s.x;
};
const endZ = (s: Soldier): number => {
  const o = lastOrder(s);
  return o && Number.isFinite(o.z) ? o.z : s.z;
};

/** Appends an order to s's queue; false when s has nothing that ends (it stands, holds or patrols), so the order
 *  should start now instead. A full queue drops it. */
function enqueue(s: Soldier, kind: OrderKind, x: number, z: number, target: number): boolean {
  if (!lastOrder(s)) return false;
  if (s.qn >= s.queue.length) return true;
  const o = s.queue[s.qn++] as UnitOrder;
  o.kind = kind;
  o.x = o.x2 = x;
  o.z = o.z2 = z;
  o.target = target;
  return true;
}

/** The current order ended (s stands on stop): the oldest queued one starts. A patrol drops the rest (it never
 *  ends). The queue's rows rotate in place (no allocation per step). */
export function uNext(s: Soldier): void {
  const q = s.queue;
  const head = q[0] as UnitOrder;
  if (head.kind === 'target') aimAt(s, head.target);
  else goTo(s, head.kind, head.x, head.z);
  for (let i = 1; i < s.qn; i++) q[i - 1] = q[i] as UnitOrder;
  q[s.qn - 1] = head;
  s.qn = head.kind === 'patrol' ? 0 : s.qn - 1;
}

/** Attack a single target, starting immediately or after the queued orders. */
export function uAttack(units: Iterable<Soldier>, target: number, queued = false): void {
  for (const s of units) {
    if (!s.alive || (queued && enqueue(s, 'target', Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, target)))
      continue;
    aimAt(s, target);
    s.qn = 0;
  }
}

/** Orders a group to (x, z) in a loose grid formation facing it: move, attack-move or patrol. `queued`: each soldier
 *  appends it to its queue, the formation laid out from where the group stands once the queue has run. */
export function uOrder(units: Iterable<Soldier>, kind: OrderKind, x: number, z: number, queued = false): void {
  // The brains send point orders one soldier at a time. A single slot has no formation offset.
  if (Array.isArray(units) && units.length === 1 && !queued && !blockedAt(x, z)) {
    const s: Soldier = units[0];
    if (s.alive) {
      goTo(s, kind, x, z);
      s.qn = 0;
    }
    return;
  }
  const list = [...units].filter((s) => s.alive);
  if (!list.length) return;
  const n = list.length;
  const sp = SOLDIER.formation;
  const fx = (s: Soldier): number => (queued ? endX(s) : s.x);
  const fz = (s: Soldier): number => (queued ? endZ(s) : s.z);
  let mx = 0;
  let mz = 0;
  for (const s of list) {
    mx += fx(s);
    mz += fz(s);
  }
  mx /= n;
  mz /= n;
  // Normalize directly. atan2 followed by sin/cos drifts across V8 versions and changes order hashes.
  const d = hypot(x - mx, z - mz);
  const ca = d ? (z - mz) / d : 1;
  const sa = d ? (x - mx) / d : 0;
  // sort soldiers by their lateral position so paths cross less
  list.sort((p, q) => (fx(p) - mx) * ca - (fz(p) - mz) * sa - ((fx(q) - mx) * ca - (fz(q) - mz) * sa));
  const slots = formationSlots(
    n,
    list.map((s) => s.def.melee === true),
  );
  const leaders: GroupPath[] | undefined = n > 1 ? [] : undefined;
  for (const [i, s] of list.entries()) {
    const ox = slots[i].col * sp;
    const oz = -slots[i].row * sp;
    const [tx, tz] = freeGoal(x + ox * ca + oz * sa, z - ox * sa + oz * ca, x, z, s, queued);
    if (queued && enqueue(s, kind, tx, tz, -1)) continue;
    goTo(s, kind, tx, tz, leaders);
    s.qn = 0;
  }
}

/** (tx, tz), or the nearest free cell when it is blocked, or the fallback when none is near. */
function freeGoal(tx: number, tz: number, fx: number, fz: number, s: Soldier, queued: boolean): [number, number] {
  if (!blockedAt(tx, tz)) return [tx, tz];
  const c = cellIdx(tx, tz);
  if (gBlock[c] === CELL.site) {
    const j = siteApproach(c, queued ? endX(s) : s.x, queued ? endZ(s) : s.z, s.f);
    if (j >= 0) return [cellX(j), cellZ(j)];
  }
  const f = c >= 0 ? nearestFree(c) : -1;
  return f >= 0 ? [cellX(f), cellZ(f)] : [fx, fz];
}
