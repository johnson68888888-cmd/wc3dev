// Everybody a fighter may strike behind one number, whichever side he is on: a zombie by its id (above 0), a soldier by
// his (below 0), a building far below both. Every rule here works for all of them, so a hostile boss fights like a
// hired one.
import { hypot } from '@wc3dev/core';
import { BLD, type Building, bDamage } from '../buildings/buildings.ts';
import type { AtkType } from '../data/damage.ts';
import { ZT } from '../data/zombies.ts';
import { canHit } from '../sim/faction.ts';
import { zStatusAdd } from '../zombies/status.ts';
import { BLAME, shoveZombie } from '../zombies/zombie-damage.ts';
import { Z, ZSTATE, zBoss, zGather, zHits, zRowOf } from '../zombies/zombies.ts';
import { dazeSoldier, mend, shoveSoldier, steady } from './ailments.ts';
import { firstFoe, sortedFoes } from './foe-query.ts';
import { edgeDist, foeBld } from './foe-target.ts';
import { GUEST } from './guest.ts';
import { strike } from './projectiles.ts';
import { SOL, type Soldier, soldierById, uDamage } from './units.ts';

export interface Foe {
  key: number;
  x: number;
  z: number;
  /** Height its middle is struck at, radius of its body. */
  y: number;
  r: number;
}
/** Keys of buildings start here and go down. */
const HOUSE = -1e9;

export const soldierOf = (key: number): Soldier | undefined => (key < 0 && key > HOUSE ? soldierById(-key) : undefined);
/** Row of zombie `key` while it is on its feet, or -1. */
export const rowOf = (key: number): number => {
  const i = key > 0 ? zRowOf(key, -1) : -1;
  return i >= 0 && Z.state[i] !== ZSTATE.dying ? i : -1;
};
export const houseOf = (key: number): Building | undefined => {
  const b = key <= HOUSE ? BLD[HOUSE - key] : undefined;
  return b?.alive ? b : undefined;
};
export const houseKey = (b: Building): number => HOUSE - b.id;

function body(key: number, x: number, z: number, y: number, r: number, out?: Foe): Foe {
  if (!out) return { key, x, z, y, r };
  out.key = key;
  out.x = x;
  out.z = z;
  out.y = y;
  out.r = r;
  return out;
}
function ofRow(i: number, out?: Foe): Foe {
  const t = ZT[Z.type[i]];
  const shape = Z.rank[i] ? GUEST.rules.shape(i) : undefined;
  return body(Z.id[i], Z.x[i], Z.z[i], shape?.high ?? t.hitY * Z.sc[i], shape?.body ?? t.rad, out);
}
const ofSoldier = (s: Soldier, out?: Foe): Foe =>
  body(-s.id, s.x, s.z, s.def.guest?.high ?? 1.1, s.def.guest?.body ?? 0.35, out);
const ofHouse = (b: Building, out?: Foe): Foe => body(houseKey(b), b.x, b.z, 1.6, b.def.w / 2, out);

/** A fresh snapshot unless the caller supplies a scratch row for immediate use. */
export function foe(key: number, out?: Foe): Foe | undefined {
  const i = rowOf(key);
  if (i >= 0) return ofRow(i, out);
  const s = soldierOf(key);
  if (s) return ofSoldier(s, out);
  const b = houseOf(key);
  return b && ofHouse(b, out);
}
/** Everybody on two legs or more whom faction `f` may strike and whose body reaches into the circle, nearest first. */
export function foesNear(f: number, x: number, z: number, r: number): Foe[] {
  const list = sortedFoes(f, x, z, r);
  const out = new Array<Foe>(list.length);
  for (let k = 0; k < list.length; k++) {
    const row = list[k];
    out[k] = row < 0 ? ofSoldier(SOL[~row]) : ofRow(row);
  }
  return out;
}
/** The first eligible body in area order without collecting the rest of the area. */
export function nearestBody(f: number, x: number, z: number, r: number, but?: ReadonlySet<number>): Foe | undefined {
  const key = firstFoe(f, x, z, r, but);
  return key ? foe(key) : undefined;
}
/** The buildings faction `f` may strike whose walls reach into the circle. */
export function housesNear(f: number, x: number, z: number, r: number): Foe[] {
  const out: Foe[] = [];
  for (const b of BLD) if (b.alive && canHit(f, b.f) && edgeDist(b, x, z) <= r) out.push(ofHouse(b));
  return out;
}
/** The enemy building known to faction `f` whose walls are nearest within the circle; its key or 0. */
export function houseNear(f: number, x: number, z: number, r: number): number {
  const id = foeBld(x, z, r, f);
  return id < 0 ? 0 : houseKey(BLD[id]);
}

/** Bosses keep their feet and their wits, on either side. */
export function firm(key: number): boolean {
  const i = rowOf(key);
  if (i >= 0) return zBoss(i);
  const s = soldierOf(key);
  return !!s && steady(s);
}
export function shove(key: number, ux: number, uz: number, length: number): void {
  const i = rowOf(key);
  if (i >= 0) {
    if (!zBoss(i)) shoveZombie(i, ux * length, uz * length, length);
    return;
  }
  const s = soldierOf(key);
  if (s) shoveSoldier(s, ux, uz, length);
}
/** Carries a foe along for `dt` seconds. */
export function drag(key: number, ux: number, uz: number, speed: number, dt: number): void {
  if (key > 0) shove(key, ux, uz, speed * dt);
  else shove(key, ux, uz, speed * 0.3);
}
/** Whether it took: a boss keeps his wits, and a building has none. */
export function daze(key: number, seconds: number): boolean {
  if (firm(key)) return false;
  const i = rowOf(key);
  const s = soldierOf(key);
  if (i >= 0) zStatusAdd(i, 'stun', seconds);
  else if (s) dazeSoldier(s, seconds);
  return i >= 0 || !!s;
}
export function slow(key: number, seconds: number, speed: number): void {
  const i = rowOf(key);
  if (i >= 0) zStatusAdd(i, 'slow', seconds, speed);
}
/** Life of `key` now, 0 once it is down. */
export function lifeOf(key: number): number {
  const i = rowOf(key);
  return Math.max(0, i >= 0 ? Z.hp[i] : (soldierOf(key)?.hp ?? houseOf(key)?.hp ?? 0));
}
/** One wound by faction `f`, `by` its soldier if it has one; returns what it cost. */
export function wound(key: number, dmg: number, atk: AtkType, f: number, by?: Soldier): number {
  const before = lifeOf(key);
  const i = rowOf(key);
  const s = soldierOf(key);
  if (i >= 0) {
    BLAME.f = f;
    strike(i, dmg, atk, false, by);
    BLAME.f = -1;
  } else if (s) uDamage(s, dmg, atk, f);
  else {
    const b = houseOf(key);
    if (b) bDamage(b, dmg, atk, f);
  }
  return before - lifeOf(key);
}
/** Gives `key` up to `amount` of its life back; returns how much it took. */
export function restore(key: number, amount: number): number {
  const i = rowOf(key);
  if (i < 0) {
    const s = soldierOf(key);
    return s ? mend(s, amount) : 0;
  }
  const given = Math.min(amount, Z.mhp[i] - Z.hp[i]);
  Z.hp[i] += given;
  return given;
}

/** A friend who has lost blood: `share` of its life is left. */
export interface Patient extends Foe {
  share: number;
  /** Its life when whole. */
  full: number;
}
/**
 * Everyone of faction `f` short of life within `r` metres: soldiers, and guards of a map that are somebody's guests.
 */
export function patients(f: number, x: number, z: number, r: number): Patient[] {
  const out: Patient[] = [];
  for (const s of SOL)
    if (s.alive && s.f === f && s.hp < s.def.hp - 1 && hypot(s.x - x, s.z - z) <= r)
      out.push({ ...ofSoldier(s), share: s.hp / s.def.hp, full: s.def.hp });
  const n = zGather(x, z, r + 1);
  const hits = zHits();
  for (let k = 0; k < n; k++) {
    const i = hits[k];
    if (!Z.rank[i] || Z.f[i] !== f || Z.state[i] === ZSTATE.dying || Z.hp[i] >= Z.mhp[i] - 1) continue;
    if (!GUEST.rules.shape(i) || hypot(Z.x[i] - x, Z.z[i] - z) > r) continue;
    out.push({ ...ofRow(i), share: Z.hp[i] / Z.mhp[i], full: Z.mhp[i] });
  }
  return out;
}
