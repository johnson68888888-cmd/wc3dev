// What the machines of the sky forge do to the horde: one clock, everything in flight, every flash and blast with its
// time, and the wounds. No drawing here.

import { ZT } from '../data/zombies.ts';
import { strike } from '../units/projectiles.ts';
import { ALOFT } from '../zombies/aloft.ts';
import { zStatusAdd } from '../zombies/status.ts';
import { shoveZombie } from '../zombies/zombie-damage.ts';
import { Z, ZSTATE, zBoss, zRowOf } from '../zombies/zombies.ts';

type ShotKind = 'shell' | 'sabot' | 'rocket' | 'rain' | 'siege' | 'sting';
export interface Shot {
  kind: ShotKind;
  /** Where it left, where it is going, where it is. */
  from: readonly [number, number, number];
  to: [number, number, number];
  x: number;
  y: number;
  z: number;
  /** Way it flies, a unit vector. */
  vx: number;
  vy: number;
  vz: number;
  t: number;
  life: number;
  /** Zombie it follows, 0: a point. */
  mark: number;
  dmg: number;
  splash: number;
  seed: number;
  readonly struck: Set<number>;
}
type NoteKind =
  | 'muzzle'
  | 'spin'
  | 'tracer'
  | 'boom'
  | 'pock'
  | 'rail'
  | 'fork'
  | 'chain'
  | 'lance'
  | 'lift'
  | 'doom'
  | 'spark'
  | 'cave'
  | 'fist'
  | 'quake'
  | 'fulgur'
  | 'scythes'
  | 'rend'
  | 'gale'
  | 'mend'
  | 'nova'
  | 'burst'
  | 'cut'
  | 'seal'
  | 'verdict'
  | 'leap'
  | 'pulse'
  | 'rift'
  | 'starfire'
  | 'gnash'
  | 'crown'
  | 'slash'
  | 'parting'
  | 'crush'
  | 'dig'
  | 'shatter'
  | 'shock'
  | 'squall'
  | 'geyser'
  | 'furrow'
  | 'maul'
  | 'launch'
  | 'crater'
  | 'cleft'
  | 'weightless'
  | 'slam'
  | 'supernova'
  | 'aftershock'
  | 'sunk'
  | 'night'
  | 'unveil';
/** Something that happened, drawn from its age. `path`: x, y, z triples it runs along. */
export interface Note {
  kind: NoteKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  at: number;
  size: number;
  seed: number;
  path: readonly number[];
}
const LIFE = 7.5;
export const WAR = {
  time: 0,
  shots: [] as Shot[],
  notes: [] as Note[],
  /** Everything dealt since the round began. */
  dealt: 0,
  felled: 0,
  /** Life given back to machines. */
  mended: 0,
  serial: 1,
  /** Zombie rows (by id) that only stand there: dummies. */
  held: new Set<number>(),
};
const soon: { at: number; run: () => void }[] = [];
/** Runs `run` in `wait` seconds, unless the round ends first. */
export function later(wait: number, run: () => void): void {
  soon.push({ at: WAR.time + wait, run });
}
export function runLate(): void {
  for (let k = soon.length - 1; k >= 0; k--) if (soon[k].at <= WAR.time) soon.splice(k, 1)[0].run();
}
export function clearWar(): void {
  WAR.shots.length = WAR.notes.length = 0;
  WAR.dealt = WAR.felled = WAR.mended = 0;
  soon.length = 0;
  WAR.held.clear();
  ALOFT.of = undefined;
}
export function note(
  kind: NoteKind,
  x: number,
  y: number,
  z: number,
  yaw: number,
  size: number,
  path: readonly number[] = [],
): void {
  WAR.notes.push({ kind, x, y, z, yaw, size, path, at: WAR.time, seed: (WAR.serial++ * 7) % 997 });
}
export function forget(): void {
  WAR.notes = WAR.notes.filter((n) => WAR.time - n.at < LIFE);
}

export const alive = (i: number): boolean =>
  i >= 0 && i < Z.n && Z.state[i] !== ZSTATE.dying && Z.state[i] !== ZSTATE.dormant;
/** Row of zombie `id`, or -1 once it is down. */
export function rowOf(id: number): number {
  const i = id > 0 ? zRowOf(id, -1) : -1;
  return alive(i) ? i : -1;
}
export const chest = (i: number): number => ZT[Z.type[i]].hitY * Z.sc[i];
export const girth = (i: number): number => ZT[Z.type[i]].rad;

/** The nearest zombie to (x, z) between `min` and `max` metres away that is not in `but`; its id or 0. */
export function nearest(x: number, z: number, max: number, min = 0, but?: ReadonlySet<number>): number {
  let best = max * max;
  let id = 0;
  for (let i = 0; i < Z.n; i++) {
    const d = (Z.x[i] - x) ** 2 + (Z.z[i] - z) ** 2;
    if (d >= best || d < min * min || !alive(i) || but?.has(Z.id[i])) continue;
    best = d;
    id = Z.id[i];
  }
  return id;
}
/** Zombie `id` loses up to `dmg` life. */
export function wound(id: number, dmg: number): void {
  const i = rowOf(id);
  if (i < 0) return;
  const before = Z.hp[i];
  strike(i, dmg, 'normal', false, undefined);
  const k = rowOf(id);
  const lost = before - (k < 0 ? 0 : Math.max(0, Z.hp[k]));
  WAR.dealt += lost;
  if (k < 0) WAR.felled++;
}
export interface Force {
  /** Metres it throws them, away from the middle or along the blow. */
  push?: number;
  stun?: number;
  /** Share of the blow left at the rim. */
  rim?: number;
  /** Struck already: nobody is struck twice. */
  struck?: Set<number>;
}
function land(id: number, dmg: number, ux: number, uz: number, f: Force): void {
  f.struck?.add(id);
  wound(id, dmg);
  const i = rowOf(id);
  if (i < 0 || zBoss(i)) return;
  if (f.push) shoveZombie(i, ux * f.push, uz * f.push, f.push);
  if (f.stun) zStatusAdd(i, 'stun', f.stun);
}
/** Everyone whose body reaches into the circle. */
export function inDisc(x: number, z: number, r: number, but?: ReadonlySet<number>): number[] {
  const out: number[] = [];
  for (let i = 0; i < Z.n; i++)
    if (alive(i) && !but?.has(Z.id[i]) && Math.hypot(Z.x[i] - x, Z.z[i] - z) <= r + girth(i)) out.push(Z.id[i]);
  return out;
}
export function blast(x: number, z: number, r: number, dmg: number, f: Force = {}): number {
  const all = inDisc(x, z, r, f.struck);
  for (const id of all) {
    const i = rowOf(id);
    if (i < 0) continue;
    const [dx, dz] = [Z.x[i] - x, Z.z[i] - z];
    const d = Math.hypot(dx, dz) || 1;
    land(id, dmg * (1 - (1 - (f.rim ?? 0.5)) * Math.min(1, d / r)), dx / d, dz / d, f);
  }
  return all.length;
}
/** Draws everyone within `r` metres `by` metres towards (x, z). */
export function pull(x: number, z: number, r: number, by: number): void {
  for (const id of inDisc(x, z, r)) {
    const i = rowOf(id);
    const [dx, dz] = [x - Z.x[i], z - Z.z[i]];
    const d = Math.hypot(dx, dz);
    if (zBoss(i) || d < 0.6) continue;
    const step = Math.min(by, d);
    shoveZombie(i, (dx / d) * step, (dz / d) * step, step);
  }
}
/** Carries everyone within `r` metres of `mid` round it by `by` radians. */
export function swirl(mid: { x: number; z: number }, r: number, by: number): void {
  if (by <= 0) return;
  const [c, s] = [Math.cos(by) - 1, Math.sin(by)];
  for (const id of inDisc(mid.x, mid.z, r)) {
    const i = rowOf(id);
    const [dx, dz] = [Z.x[i] - mid.x, Z.z[i] - mid.z];
    if (!zBoss(i)) shoveZombie(i, dx * c - dz * s, dx * s + dz * c, 1);
  }
}
/** Everyone in the strip from (x, z) along `yaw` between `from` and `to` metres, `half` to each side, nearest first. */
function inLane(x: number, z: number, yaw: number, from: number, to: number, half: number): number[] {
  const [ux, uz] = [Math.sin(yaw), Math.cos(yaw)];
  const hit: [number, number][] = [];
  for (let i = 0; i < Z.n; i++) {
    if (!alive(i)) continue;
    const [dx, dz] = [Z.x[i] - x, Z.z[i] - z];
    const a = dx * ux + dz * uz;
    if (a > from && a < to && Math.abs(dx * uz - dz * ux) <= half + girth(i)) hit.push([a, Z.id[i]]);
  }
  return hit.sort((p, q) => p[0] - q[0]).map((p) => p[1]);
}
/** Everyone within `r` metres before (x, z), `half` radians to each side of `yaw`. */
export function sector(
  x: number,
  z: number,
  yaw: number,
  r: number,
  half: number,
  dmg: number,
  f: Force = {},
): number[] {
  const all = inDisc(x, z, r, f.struck).filter((id) => {
    const i = rowOf(id);
    const off = Math.atan2(Z.x[i] - x, Z.z[i] - z) - yaw;
    return Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < half;
  });
  for (const id of all) land(id, dmg, Math.sin(yaw), Math.cos(yaw), f);
  return all;
}
export function rake(
  x: number,
  z: number,
  yaw: number,
  from: number,
  to: number,
  half: number,
  dmg: number,
  f: Force = {},
): number[] {
  const all = inLane(x, z, yaw, from, to, half).filter((id) => !f.struck?.has(id));
  for (const id of all) land(id, dmg, Math.sin(yaw), Math.cos(yaw), f);
  return all;
}
