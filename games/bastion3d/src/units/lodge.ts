// Fighters of a neutral house that live in bodies of the game's own: a wild guard in a row of the horde's table, which
// its camp wakes, leashes and walks home like any other, or a hired one in a soldier (lodge-hired.ts). The body walks,
// picks its foe and counts its wounds; the tenant follows it, strikes by its own clips, and moves it while a move runs.
import type { Building } from '../buildings/buildings.ts';
import { GUARD_STATS, type GuardId, guardOf } from '../data/hall-posts.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { losFree } from '../world/flow.ts';
import { scaleOf } from '../zombies/hall-camp.ts';
import { Z, ZSTATE, zRowOf } from '../zombies/zombies.ts';
import { houseKey, housesNear } from './foes.ts';
import type { Soldier } from './units.ts';

/** Seconds after a wound in which a guard with nobody before it turns on the building that shoots. */
const VENGEFUL = 5;
/** The crowd asks once a step of the simulation (s). */
export const STEP = 0.05;

export interface Tenant {
  /** Which guard it is now: a lord changes. */
  readonly guardId: GuardId;
  /** Its key as a foe: a zombie's id, a soldier's below zero, 0 for one that lives by itself in a lab. */
  key: number;
  f: number;
  x: number;
  z: number;
  yaw: number;
  px: number;
  pz: number;
  pyaw: number;
  hp: number;
  whole: number;
  /** How many times its kind's blow it strikes. */
  might: number;
  readonly down: boolean;
  /** Between two moves: its body may walk. */
  readonly still: boolean;
  /** Waking or changing: neither wounds nor stuns reach it. */
  readonly sealed: boolean;
  readonly asleep: boolean;
  /** Something of the last fight is left on it. */
  readonly restless: boolean;
  /** Metres from its middle at which its longest move finds a building. */
  readonly arm: number;
  /** One ordinary blow before `might`. */
  readonly blow: number;
  begin(clip: string): void;
  live(dt: number): void;
  step(dt: number): void;
  /** Its host has brought it before foe `key`: true while it sees to that one. */
  meet(key: number, dt: number): boolean;
  /** Its own idea beside the fight; true once it has started on it. */
  tend(): boolean;
  guard(dmg: number): number;
  feel(dmg: number): void;
  rouse(): void;
  calmDown(): void;
}
export interface House<T extends Tenant> {
  readonly tenants: T[];
  make(id: GuardId, x: number, z: number, yaw: number, f: number): T | undefined;
  readonly ranks: Readonly<Record<string, number>>;
  /** Life and whole life of the body once it takes the form `m` has now; without it that form's own, whole. */
  carries?(m: T): readonly [number, number];
  /** It has just fallen, before its clip begins. */
  fallen?(m: T): void;
}
export function lodge<T extends Tenant>(
  house: House<T>,
  id: GuardId,
  at: { x: number; z: number; yaw: number; f: number },
  key: number,
): T | undefined {
  const m = house.make(id, at.x, at.z, at.yaw, at.f);
  if (!m) return;
  m.key = key;
  house.tenants.push(m);
  return m;
}
/** Whoever lived for it is gone: it falls where it stood. */
export function fall<T extends Tenant>(house: House<T>, m: T, dt: number): void {
  if (!m.down) {
    m.hp = 0;
    house.fallen?.(m);
    m.begin('Death');
  }
  m.step(dt);
}

/** The wild ones of a house. */
export class Wild<T extends Tenant> {
  private readonly house: House<T>;
  private readonly lowest: number;
  private readonly highest: number;
  constructor(house: House<T>) {
    this.house = house;
    this.lowest = Math.min(...Object.values(house.ranks));
    this.highest = Math.max(...Object.values(house.ranks));
  }
  owns(i: number): boolean {
    return Z.rank[i] >= this.lowest && Z.rank[i] <= this.highest;
  }
  /** Whoever lives in row `i` of the horde's table. */
  in(i: number): T | undefined {
    if (!this.owns(i)) return;
    const key = Z.id[i];
    const all = this.house.tenants;
    for (let k = 0; k < all.length; k++) if (all[k].key === key) return all[k];
    return;
  }
  /** Zombie row `i`, already ranked and placed, becomes one of the guards, asleep. */
  enrol(i: number): void {
    const id = this.owns(i) ? guardOf(Z.rank[i]) : undefined;
    if (id) lodge(this.house, id, { x: Z.x[i], z: Z.z[i], yaw: Z.yaw[i], f: Z.f[i] }, Z.id[i])?.calmDown();
  }
  step(m: T, dt: number, now: number): void {
    const i = zRowOf(m.key, -1);
    if (i < 0 || Z.state[i] === ZSTATE.dying) {
      fall(this.house, m, dt);
      return;
    }
    pull(m, i);
    if (Z.state[i] === ZSTATE.dormant) {
      // home and asleep: nothing of the last fight is left
      if (m.restless) m.calmDown();
      this.reshape(m, i);
      m.live(dt);
      return;
    }
    if (m.asleep) m.rouse();
    // a change throws everyone far off: it must not lie down again in the middle of it
    if (m.sealed) Z.hitT[i] = now;
    this.fight(m, i, dt, now);
  }
  private fight(m: T, i: number, dt: number, now: number): void {
    const dazed = Z.stun[i] > 0 && !m.sealed;
    if (dazed && !m.still) m.begin('Idle');
    const busy = !m.still;
    m.live(dt);
    if (!dazed && !busy && !m.tend()) avenge(m, i, dt, now);
    this.reshape(m, i);
    if (busy || !m.still || m.x !== Z.x[i] || m.z !== Z.z[i]) push(m, i);
  }
  /** The body takes the shape of the form it is in now, whole. */
  private reshape(m: T, i: number): void {
    const rank = this.house.ranks[m.guardId];
    if (Z.rank[i] === rank) return;
    Z.rank[i] = rank;
    const own = GUARD_STATS[m.guardId].hp;
    [Z.hp[i], Z.mhp[i]] = this.house.carries?.(m) ?? [own, own];
    Z.sc[i] = scaleOf(m.guardId);
  }
  /** Row `i` has a living soldier before it: true while the guard sees to him. */
  strike(i: number, s: Soldier): boolean {
    const m = this.in(i);
    if (!m) return false;
    if (!m.still) return true;
    if (!losFree(Z.x[i], Z.z[i], s.x, s.z, Z.f[i])) return false;
    return confront(m, i, -s.id);
  }
  /** Row `i` stands before a building in its way. */
  raze(i: number, b: Building): boolean {
    const m = this.in(i);
    return !!m && (!m.still || confront(m, i, houseKey(b)));
  }
  /** What a wound of `dmg` to row `i` leaves for its life; the guard feels it. */
  bear(i: number, dmg: number): number {
    const m = this.in(i);
    if (!m) return dmg;
    m.hp = Z.hp[i];
    const left = m.guard(dmg);
    m.feel(left);
    return left;
  }
  holds(i: number): boolean {
    const m = this.in(i);
    return !!m && !m.still;
  }
}
function pull(m: Tenant, i: number): void {
  [m.px, m.pz, m.pyaw] = [m.x, m.z, m.yaw];
  [m.x, m.z, m.yaw] = [Z.x[i], Z.z[i], Z.yaw[i]];
  m.hp = Z.hp[i];
  m.whole = Z.mhp[i];
  m.f = Z.f[i];
}
function push(m: Tenant, i: number): void {
  [Z.x[i], Z.z[i], Z.yaw[i]] = [m.x, m.z, m.yaw];
  Z.vx[i] = Z.vz[i] = 0;
  Z.mode[i] = ANIM.idle;
}
/** Shot at with nobody in sight, it answers the nearest building its blows reach. */
function avenge(m: Tenant, i: number, dt: number, now: number): void {
  if (Z.tgt[i] >= 0 || now - Z.hitT[i] > VENGEFUL) return;
  const near = housesNear(m.f, m.x, m.z, m.arm).sort(
    (a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z) || b.key - a.key,
  );
  if (near.length) m.meet(near[0].key, dt);
}
/** Turns it to foe `key` or starts a blow; false: out of reach. */
function confront(m: Tenant, i: number, key: number): boolean {
  [m.x, m.z, m.yaw] = [Z.x[i], Z.z[i], Z.yaw[i]];
  if (!m.meet(key, STEP)) return false;
  push(m, i);
  return true;
}
