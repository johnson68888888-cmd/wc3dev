// What the forge's blows do to whoever stands in them, on either side: circles, wedges, lanes, and the pull of a sun.
import type { AtkType } from '../data/damage.ts';
import { daze, drag, type Foe, firm, foesNear, housesNear, lifeOf, shove, soldierOf, wound } from '../units/foes.ts';
import { type By, type Force, WAR } from './war.ts';

const ATK: AtkType = 'normal';
/** Foe `key` loses up to `dmg` life. */
export function hit(by: By, key: number, dmg: number): void {
  if (lifeOf(key) <= 0) return;
  WAR.dealt += wound(key, dmg, ATK, by.f, soldierOf(by.key));
  if (lifeOf(key) <= 0) WAR.felled++;
}
/** The foe nearest to (x, z) between `min` and `max` metres away that is not in `but`; its key or 0. */
export function nearest(by: By, x: number, z: number, max: number, min = 0, but?: ReadonlySet<number>): number {
  let best = max;
  let key = 0;
  for (const q of foesNear(by.f, x, z, max)) {
    const d = Math.hypot(q.x - x, q.z - z);
    if (d >= best || d < min || but?.has(q.key)) continue;
    best = d;
    key = q.key;
  }
  return key;
}
function land(by: By, key: number, dmg: number, ux: number, uz: number, f: Force): void {
  f.struck?.add(key);
  hit(by, key, dmg);
  if (firm(key)) return;
  if (f.push) shove(key, ux, uz, f.push);
  if (f.stun) daze(key, f.stun);
}
/** Everyone whose body reaches into the circle, buildings last. */
export function inDisc(by: By, x: number, z: number, r: number, but?: ReadonlySet<number>): Foe[] {
  const all = [...foesNear(by.f, x, z, r), ...housesNear(by.f, x, z, r)];
  return but ? all.filter((q) => !but.has(q.key)) : all;
}
export function blast(by: By, x: number, z: number, r: number, dmg: number, f: Force = {}): void {
  for (const q of inDisc(by, x, z, r, f.struck)) {
    const [dx, dz] = [q.x - x, q.z - z];
    const d = Math.hypot(dx, dz) || 1;
    land(by, q.key, dmg * (1 - (1 - (f.rim ?? 0.5)) * Math.min(1, d / r)), dx / d, dz / d, f);
  }
}
/** Draws everyone within `r` metres `by` metres towards (x, z), over `dt` seconds. */
export function pull(side: By, x: number, z: number, r: number, by: number, dt: number): void {
  for (const q of foesNear(side.f, x, z, r)) {
    const [dx, dz] = [x - q.x, z - q.z];
    const d = Math.hypot(dx, dz);
    if (d >= 0.6) drag(q.key, dx / d, dz / d, Math.min(by, d) / dt, dt);
  }
}
/** Carries everyone within `r` metres of `mid` round it by `by` radians, over `dt` seconds. */
export function swirl(side: By, mid: { x: number; z: number }, r: number, by: number, dt: number): void {
  if (by <= 0 || dt <= 0) return;
  const [c, s] = [Math.cos(by) - 1, Math.sin(by)];
  for (const q of foesNear(side.f, mid.x, mid.z, r)) {
    const [dx, dz] = [q.x - mid.x, q.z - mid.z];
    const [mx, mz] = [dx * c - dz * s, dx * s + dz * c];
    const far = Math.hypot(mx, mz);
    if (far > 1e-6) drag(q.key, mx / far, mz / far, far / dt, dt);
  }
}
/** Everyone within `r` metres before (x, z), `half` radians to each side of `yaw`. */
export function sector(
  by: By,
  x: number,
  z: number,
  yaw: number,
  r: number,
  half: number,
  dmg: number,
  f: Force = {},
): number[] {
  const all = inDisc(by, x, z, r, f.struck).filter((q) => {
    const off = Math.atan2(q.x - x, q.z - z) - yaw;
    return Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < half;
  });
  for (const q of all) land(by, q.key, dmg, Math.sin(yaw), Math.cos(yaw), f);
  return all.map((q) => q.key);
}
/** Everyone in the strip from (x, z) along `yaw` between `from` and `to` metres, `half` to each side; returns those
 *  struck, nearest first. */
export function rake(
  by: By,
  x: number,
  z: number,
  yaw: number,
  from: number,
  to: number,
  half: number,
  dmg: number,
  f: Force = {},
): number[] {
  const [ux, uz] = [Math.sin(yaw), Math.cos(yaw)];
  const mid = (from + to) / 2;
  const along = (q: Foe) => (q.x - x) * ux + (q.z - z) * uz;
  const all = inDisc(by, x + ux * mid, z + uz * mid, Math.hypot((to - from) / 2, half), f.struck)
    .filter((q) => along(q) > from && along(q) < to)
    .filter((q) => Math.abs((q.x - x) * uz - (q.z - z) * ux) <= half + q.r)
    .sort((p, q) => along(p) - along(q) || p.key - q.key);
  for (const q of all) land(by, q.key, dmg, ux, uz, f);
  return all.map((q) => q.key);
}
