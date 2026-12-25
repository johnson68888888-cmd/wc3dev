// Walls that stop what is thrown at them: the archon's cut across the front, his five panes, the barrier tower's dome.
// A shot is stopped where its way meets the wall, and only there does the wall light up.

import { canHit } from '../sim/faction.ts';
import type { P3 } from '../sky/act-kit.ts';
import { groundY } from '../world/heights.ts';
import { type ArcaneShot, nextId, REALM, sign } from './realm.ts';

export interface Ward {
  readonly id: number;
  readonly who: number;
  readonly f: number;
  /** Part of a ball of radius `r` round (x, z): `half` radians to each side of `yaw`. */
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly r: number;
  readonly half: number;
  readonly from: number;
  readonly until: number;
  /** Shots it still stops. */
  left: number;
  /** Damage it has stopped. */
  held: number;
}
export const WARDS: Ward[] = [];
export function raiseWard(w: Omit<Ward, 'id' | 'from' | 'held'>): Ward {
  const own = { ...w, id: nextId(), from: REALM.time, held: 0 };
  WARDS.push(own);
  return own;
}
export const wardsOf = (who: number): Ward[] => WARDS.filter((w) => w.who === who);
export function dropWards(who?: number): void {
  for (let k = WARDS.length - 1; k >= 0; k--) if (who === undefined || WARDS[k].who === who) WARDS.splice(k, 1);
}
/** Where the way from `a` to `b` goes in through `w`, or nothing. */
export function wardCrossing(w: Ward, a: P3, b: P3): P3 | undefined {
  const y = groundY(w.x, w.z);
  const from = [a[0] - w.x, a[1] - y, a[2] - w.z];
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const aa = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
  const bb = from[0] * d[0] + from[1] * d[1] + from[2] * d[2];
  const cc = from[0] ** 2 + from[1] ** 2 + from[2] ** 2 - w.r ** 2;
  const root = bb * bb - aa * cc;
  if (cc < 0 || aa < 1e-9 || root < 0) return;
  const u = (-bb - Math.sqrt(root)) / aa;
  if (u < 0 || u > 1) return;
  const at: P3 = [a[0] + d[0] * u, a[1] + d[1] * u, a[2] + d[2] * u];
  const off = Math.atan2(at[0] - w.x, at[2] - w.z) - w.yaw;
  return Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) <= w.half ? at : undefined;
}
export function stops(s: ArcaneShot, was: P3): boolean {
  for (const w of WARDS) {
    if (w.left <= 0 || w.until <= REALM.time || !canHit(s.by.f, w.f)) continue;
    const at = wardCrossing(w, was, [s.x, s.y, s.z]);
    if (!at) continue;
    w.left--;
    w.held += s.dmg;
    REALM.stopped++;
    sign('dent', at[0], at[1], at[2], Math.atan2(at[0] - w.x, at[2] - w.z), 1, [w.x, groundY(w.x, w.z), w.z]);
    return true;
  }
  return false;
}
/** Share of a wound that a wall of light holds back from a friend behind it. */
const HOLDS = 0.6;
/** What is left of `dmg` to somebody of faction `f` at (x, z). */
export function behindWard(f: number, x: number, z: number, dmg: number): number {
  for (let k = 0; k < WARDS.length; k++) {
    const w = WARDS[k];
    if (w.f !== f || w.until <= REALM.time || (x - w.x) ** 2 + (z - w.z) ** 2 > w.r ** 2) continue;
    w.held += dmg * HOLDS;
    return dmg * (1 - HOLDS);
  }
  return dmg;
}
export function stepWards(): void {
  for (let k = WARDS.length - 1; k >= 0; k--) if (WARDS[k].until <= REALM.time) WARDS.splice(k, 1);
}
