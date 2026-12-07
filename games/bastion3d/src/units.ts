// Soldier store: spawning, damage, group orders in formation, barracks training rules. No three / DOM.

import { TAU } from '@wc3dev/core';
import { type HaltOrder, newOrder, type OrderKind, setOrder, setTarget, type UnitOrder } from '@wc3dev/rts/sim';
import { ANIM } from './anim-mode.ts';
import { BLD, type Building } from './buildings.ts';
import { BLD_RULES } from './data/buildings.ts';
import { SOLDIER, UDEF, type UnitDef, type UnitKey } from './data/units.ts';
import { E, EV } from './events.ts';
import { astar, nearestFree, type Path } from './flow.ts';
import { G } from './game-state.ts';
import { blockedAt, cellIdx, cellX, cellZ } from './grid.ts';
import type { SoldierId, ZombieId } from './ids.ts';
import { SR } from './sim-rng.ts';

export interface Soldier {
  id: SoldierId;
  /** index in SOL; zombies keep it as their target */
  slot: number;
  def: UnitDef;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  alive: boolean;
  /** dead, body on the ground until it rises as a zombie */
  dying: boolean;
  path: Path | null;
  /** next waypoint in path */
  pi: number;
  /** shot cooldown s */
  cd: number;
  /** animation (ANIM) */
  mode: number;
  mt: number;
  ph: number;
  vr: number;
  shotT: number;
  hitT: number;
  vx: number;
  vz: number;
  /** target zombie id and its last known index */
  tid: ZombieId | -1;
  tzi: number;
  stuck: number;
  /** current order; its point is this soldier's own goal (a group order spreads them in formation) */
  order: UnitOrder;
  /** zombies this soldier killed */
  kills: number;
  /** previous-step x / z / yaw / ph for render interpolation */
  px: number;
  pz: number;
  pyaw: number;
  pph: number;
}

/** Unit kinds in UDEF order (event payloads carry the index). */
export const UNIT_KEYS = Object.keys(UDEF) as UnitKey[];
export const SOL: Soldier[] = []; // slots are reused; zombies keep slot indices as targets
export const SOL_IDS = { next: 1 }; // next soldier id

/** Removes every soldier and restarts ids (new game). */
export function uClear(): void {
  SOL.length = 0;
  SOL_IDS.next = 1;
}

/** Adds a soldier in the first free slot. */
export function uSpawn(key: UnitKey, x: number, z: number): Soldier {
  let k = SOL.findIndex((s) => !s.alive && !s.dying);
  const def = UDEF[key];
  const cd = SR.units() * SOLDIER.firstShot; // draw order matters for determinism: cd, ph, vr
  const ph = SR.units() * TAU;
  const s: Soldier = {
    id: SOL_IDS.next++ as SoldierId,
    slot: 0,
    def,
    x,
    z,
    yaw: Math.PI,
    hp: def.hp,
    alive: true,
    dying: false,
    path: null,
    pi: 0,
    cd,
    mode: ANIM.idle,
    mt: 0,
    ph,
    vr: SR.units(),
    shotT: 9,
    hitT: -99,
    vx: 0,
    vz: 0,
    tid: -1,
    tzi: -1,
    stuck: 0,
    order: newOrder(x, z),
    kills: 0,
    px: x,
    pz: z,
    pyaw: Math.PI,
    pph: ph,
  };
  if (k < 0) {
    k = SOL.length;
    SOL.push(s);
  } else SOL[k] = s;
  s.slot = k;
  return s;
}

/** Remembers this step's pose for render interpolation; call at the start of every step. */
export function uKeepPrev(): void {
  for (const s of SOL) {
    s.px = s.x;
    s.pz = s.z;
    s.pyaw = s.yaw;
    s.pph = s.ph;
  }
}

/** Population used by living soldiers and training queues. */
export function popUsed(): number {
  let n = 0;
  for (const s of SOL) if (s.alive) n += s.def.pop;
  for (const b of BLD) if (b.alive) for (const q of b.queue) n += UDEF[q].pop;
  return n;
}

export function uDamage(s: Soldier, dmg: number): void {
  if (!s.alive) return;
  s.hp -= dmg;
  s.hitT = G.time;
  EV.emit(E.soldierHit, s.x, 0, s.z);
  if (s.hp > 0) return;
  s.alive = false;
  s.dying = true;
  s.mt = 0;
  s.mode = ANIM.die;
  G.deaths++;
}

/** Sends a soldier on a new path to its order point (also its goal when re-pathing after getting stuck). */
export function uGo(s: Soldier): void {
  s.path = astar(s.x, s.z, s.order.x, s.order.z);
  s.pi = 0;
  s.stuck = 0;
}

/** Stop or hold position: stand where they are, drop the path and the target. */
export function uHalt(units: Iterable<Soldier>, kind: HaltOrder): void {
  for (const s of units) {
    if (!s.alive) continue;
    setOrder(s.order, kind, s.x, s.z, s.x, s.z);
    s.path = null;
    s.tid = -1;
  }
}

/** Attack one zombie (its id): each soldier walks into range and fires at it alone. */
export function uAttack(units: Iterable<Soldier>, target: ZombieId): void {
  for (const s of units) {
    if (!s.alive) continue;
    setTarget(s.order, target);
    // no point yet: the first step paths toward the zombie (later only once it moved away)
    s.order.x = s.order.z = Number.POSITIVE_INFINITY;
    s.path = null;
  }
}

/** Orders a group to (x, z) in a loose grid formation facing it: move, attack-move or patrol. */
export function uOrder(units: Iterable<Soldier>, kind: OrderKind, x: number, z: number): void {
  const list = [...units].filter((s) => s.alive);
  if (!list.length) return;
  const n = list.length;
  const cols = Math.ceil(Math.sqrt(n));
  const sp = SOLDIER.formation;
  let mx = 0;
  let mz = 0;
  for (const s of list) {
    mx += s.x;
    mz += s.z;
  }
  mx /= n;
  mz /= n;
  const a = Math.atan2(x - mx, z - mz);
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  // sort soldiers by their lateral position so paths cross less
  list.sort((p, q) => (p.x - mx) * ca - (p.z - mz) * sa - ((q.x - mx) * ca - (q.z - mz) * sa));
  for (const [i, s] of list.entries()) {
    const ox = ((i % cols) - (cols - 1) / 2) * sp;
    const oz = -Math.floor(i / cols) * sp;
    const [tx, tz] = freeGoal(x + ox * ca + oz * sa, z - ox * sa + oz * ca, x, z);
    setOrder(s.order, kind, tx, tz, s.x, s.z);
    uGo(s);
    s.tid = -1;
  }
}

/** (tx, tz), or the nearest free cell when it is blocked, or the fallback when none is near. */
function freeGoal(tx: number, tz: number, fx: number, fz: number): [number, number] {
  if (!blockedAt(tx, tz)) return [tx, tz];
  const c = cellIdx(tx, tz);
  const f = c >= 0 ? nearestFree(c) : -1;
  return f >= 0 ? [cellX(f), cellZ(f)] : [fx, fz];
}

/** Why barracks b can't train a `key` unit now, or ''. */
export function trainCheck(b: Building | undefined, key: string): string {
  const def = UDEF[key as UnitKey];
  if (!def || !b?.alive || !b.done || b.def.key !== 'barracks') return '无法训练';
  if (b.queue.length >= BLD_RULES.queue) return '队列已满';
  if (G.gold < def.gold || G.wood < def.wood) return '资源不足';
  if (popUsed() + def.pop > G.popCap) return '人口不足，请建造民居';
  return '';
}

export function trainApply(b: Building, key: UnitKey): void {
  const def = UDEF[key];
  G.gold -= def.gold;
  G.wood -= def.wood;
  b.queue.push(key);
}

/** Barracks training: the head of each queue comes out when done and walks to the rally point. */
export function trainStep(dt: number): void {
  for (const b of BLD) {
    if (!b.alive || !b.done || !b.queue.length) continue;
    const def = UDEF[b.queue[0]];
    b.qt += dt;
    if (b.qt < def.bt) continue;
    b.queue.shift();
    b.qt = b.queue.length ? b.qt - def.bt : 0; // the next unit keeps the step overshoot
    const front = b.z + b.def.w / 2;
    const s = uSpawn(def.key, b.x, front + BLD_RULES.doorOut);
    const rx = b.rally ? b.rally[0] : b.x + (SR.units() - 0.5) * BLD_RULES.rallySpread;
    const rz = b.rally ? b.rally[1] : front + BLD_RULES.rallyAhead + SR.units() * BLD_RULES.rallyDepth;
    setOrder(s.order, 'attack', rx, rz, s.x, s.z);
    uGo(s);
    EV.emit(E.trained, s.x, 0, s.z, 0, UNIT_KEYS.indexOf(def.key));
  }
}
