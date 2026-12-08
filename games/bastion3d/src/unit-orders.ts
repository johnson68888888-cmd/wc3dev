// Unit orders: group orders in formation, stop / hold, attack one zombie, and each soldier's Shift order queue.

import { type HaltOrder, ORDER_RULES, type OrderKind, setOrder, setTarget, type UnitOrder } from '@wc3dev/rts/sim';
import { SOLDIER } from './data/units.ts';
import { nearestFree } from './flow.ts';
import { blockedAt, cellIdx, cellX, cellZ } from './grid.ts';
import type { ZombieId } from './ids.ts';
import { type Soldier, uGo } from './units.ts';

/** Stop or hold position: stand where they are, drop the path, the target and the queue. */
export function uHalt(units: Iterable<Soldier>, kind: HaltOrder): void {
  for (const s of units) {
    if (!s.alive) continue;
    setOrder(s.order, kind, s.x, s.z, s.x, s.z);
    s.path = null;
    s.tid = -1;
    s.qn = 0;
  }
}

/** Soldier s walks to its own goal (tx, tz) on a point order; a patrol runs between there and where s stands. */
function goTo(s: Soldier, kind: OrderKind, tx: number, tz: number): void {
  setOrder(s.order, kind, tx, tz, s.x, s.z);
  uGo(s);
  s.tid = -1;
}

/** Soldier s attacks one zombie; no point yet: the first step paths toward it (later only once it moved away). */
function aimAt(s: Soldier, target: ZombieId): void {
  setTarget(s.order, target);
  s.order.x = s.order.z = Number.POSITIVE_INFINITY;
  s.path = null;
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
  if (head.kind === 'target') aimAt(s, head.target as ZombieId);
  else goTo(s, head.kind, head.x, head.z);
  for (let i = 1; i < s.qn; i++) q[i - 1] = q[i] as UnitOrder;
  q[s.qn - 1] = head;
  s.qn = head.kind === 'patrol' ? 0 : s.qn - 1;
}

/** Attack one zombie (its id): each soldier walks into range and fires at it alone; `queued`: after its queue. */
export function uAttack(units: Iterable<Soldier>, target: ZombieId, queued = false): void {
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
  const list = [...units].filter((s) => s.alive);
  if (!list.length) return;
  const n = list.length;
  const cols = Math.ceil(Math.sqrt(n));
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
  const a = Math.atan2(x - mx, z - mz);
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  // sort soldiers by their lateral position so paths cross less
  list.sort((p, q) => (fx(p) - mx) * ca - (fz(p) - mz) * sa - ((fx(q) - mx) * ca - (fz(q) - mz) * sa));
  for (const [i, s] of list.entries()) {
    const ox = ((i % cols) - (cols - 1) / 2) * sp;
    const oz = -Math.floor(i / cols) * sp;
    const [tx, tz] = freeGoal(x + ox * ca + oz * sa, z - ox * sa + oz * ca, x, z);
    if (queued && enqueue(s, kind, tx, tz, -1)) continue;
    goTo(s, kind, tx, tz);
    s.qn = 0;
  }
}

/** (tx, tz), or the nearest free cell when it is blocked, or the fallback when none is near. */
function freeGoal(tx: number, tz: number, fx: number, fz: number): [number, number] {
  if (!blockedAt(tx, tz)) return [tx, tz];
  const c = cellIdx(tx, tz);
  const f = c >= 0 ? nearestFree(c) : -1;
  return f >= 0 ? [cellX(f), cellZ(f)] : [fx, fz];
}
