// Whom the court fights: zombie rows and soldiers behind one number. A key stays with its body (zombie ids are
// positive, soldiers' negative); every rule here works for both, so a hostile empress fights like a hired one.
import { hypot } from '@wc3dev/core';
import type { AtkType } from '../data/damage.ts';
import { TIDE } from '../data/tide.ts';
import { ZT } from '../data/zombies.ts';
import { canHit } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { dazeSoldier, mend, shoveSoldier, sunderSoldier } from '../units/ailments.ts';
import { rollShot } from '../units/combat-stats.ts';
import { CRACKED } from '../units/guest.ts';
import { strike } from '../units/projectiles.ts';
import { SOL, type Soldier, uDamage } from '../units/units.ts';
import { zStatusAdd } from '../zombies/status.ts';
import { shoveZombie } from '../zombies/zombie-damage.ts';
import { Z, ZSTATE, zBoss, zGather, zHits, zRowOf } from '../zombies/zombies.ts';
import { cast, type Member, splash, TIDES } from './court.ts';

export interface Foe {
  key: number;
  x: number;
  z: number;
  /** Height its middle is struck at, radius of its body. */
  y: number;
  r: number;
}
const soldier = (key: number): Soldier | undefined => {
  for (const s of SOL) if (s.id === -key) return s.alive ? s : undefined;
  return;
};
const row = (key: number): number => {
  const i = key > 0 ? zRowOf(key, -1) : -1;
  return i >= 0 && Z.state[i] !== ZSTATE.dying ? i : -1;
};
const proxied = (id: number): Member | undefined => TIDES.members.find((m) => m.proxy === id);
function ofRow(i: number): Foe {
  const t = ZT[Z.type[i]];
  const guest = TIDES.members.length ? proxied(Z.id[i])?.s.def.guest : undefined;
  return { key: Z.id[i], x: Z.x[i], z: Z.z[i], y: guest ? 2.6 : t.hitY * Z.sc[i], r: guest?.body ?? t.rad };
}
const ofSoldier = (s: Soldier): Foe => ({ key: -s.id, x: s.x, z: s.z, y: 1.1, r: s.def.guest?.body ?? 0.35 });

export function foe(key: number): Foe | undefined {
  const i = row(key);
  if (i >= 0) return ofRow(i);
  const s = key < 0 ? soldier(key) : undefined;
  return s && ofSoldier(s);
}
/** Its own key, as others would strike it. */
export const keyOf = (m: Member): number => m.proxy || -m.s.id;
/** A friend who has lost blood: `share` of its life left. */
export interface Patient {
  key: number;
  x: number;
  z: number;
  share: number;
}
/** Everyone of faction `f` short of life: soldiers, and the court's own guards on a map. */
export function patients(f: number): Patient[] {
  const out: Patient[] = [];
  for (const s of SOL)
    if (s.alive && s.f === f && s.hp < s.def.hp - 1) out.push({ key: -s.id, x: s.x, z: s.z, share: s.hp / s.def.hp });
  for (const m of TIDES.members) {
    const i = m.wild ? row(m.proxy) : -1;
    if (i >= 0 && Z.f[i] === f && Z.hp[i] < Z.mhp[i] - 1)
      out.push({ key: m.proxy, x: Z.x[i], z: Z.z[i], share: Z.hp[i] / Z.mhp[i] });
  }
  return out;
}
/** Gives `key` up to `amount` of its life back; returns how much it took. */
export function restore(key: number, amount: number): number {
  const i = row(key);
  if (i < 0) {
    const s = soldier(key);
    return s ? mend(s, amount) : 0;
  }
  const given = Math.min(amount, Z.mhp[i] - Z.hp[i]);
  Z.hp[i] += given;
  return given;
}
/** Everybody faction `f` may strike whose body reaches into the circle, nearest first. */
export function foesNear(f: number, x: number, z: number, r: number): Foe[] {
  const out: Foe[] = [];
  const n = zGather(x, z, r + 2);
  const rows = zHits().slice(0, n);
  for (const i of rows)
    if (Z.state[i] !== ZSTATE.dying && Z.state[i] !== ZSTATE.dormant && canHit(f, Z.f[i])) out.push(ofRow(i));
  for (const s of SOL) if (s.alive && canHit(f, s.f) && !hidden(s)) out.push(ofSoldier(s));
  const d = (q: Foe) => hypot(q.x - x, q.z - z) - q.r;
  return out.filter((q) => d(q) <= r).sort((a, b) => d(a) - d(b) || a.key - b.key);
}
/** A hostile fighter is struck through its zombie row, never twice. */
const hidden = (s: Soldier): boolean => TIDES.members.some((m) => m.s === s && m.proxy > 0 && !m.wild);

/** Bosses keep their feet and their wits. */
export function firm(key: number): boolean {
  const i = row(key);
  if (i >= 0) return zBoss(i);
  return false;
}
export function shove(key: number, ux: number, uz: number, length: number): void {
  const i = row(key);
  if (i >= 0) {
    if (!zBoss(i)) shoveZombie(i, ux * length, uz * length, length);
    return;
  }
  const s = soldier(key);
  if (s) shoveSoldier(s, ux, uz, length);
}
/** Carries a foe along for one step of `dt`. */
export function drag(key: number, ux: number, uz: number, speed: number, dt: number): void {
  if (key > 0) shove(key, ux, uz, speed * dt);
  else shove(key, ux, uz, speed * 0.3);
}
export function stun(by: Member, q: Foe, seconds: number): void {
  if (firm(q.key)) return;
  const i = row(q.key);
  if (i >= 0) zStatusAdd(i, 'stun', seconds);
  else {
    const s = soldier(q.key);
    if (!s) return;
    dazeSoldier(s, seconds);
  }
  splash('stun', by, q.x, q.y, q.z, seconds);
}
export function slow(key: number, seconds: number, speed: number): void {
  const i = row(key);
  if (i >= 0) zStatusAdd(i, 'slow', seconds, speed);
}
export function sunder(by: Member, q: Foe, points: number, seconds: number): void {
  const i = row(q.key);
  if (i >= 0) CRACKED.set(q.key, { by: points, until: G.time + seconds });
  else {
    const s = soldier(q.key);
    if (s) sunderSoldier(s, points, seconds);
  }
  splash('sunder', by, q.x, q.y, q.z, points);
}

/** What one ordinary blow of `m` does: a hired one's counts its rank, the forge's work and every other bonus. */
export const swing = (m: Member): number => (m.proxy ? m.s.def.dmg : rollShot(m.s).dmg);

/** One wound. The empress's wounds fill the foe's tide mark unless they are the mark's own. */
export function hurt(by: Member, q: Foe, dmg: number, quiet = false): void {
  const atk = by.s.def.atkType as AtkType;
  const i = row(q.key);
  const s = i < 0 ? soldier(q.key) : undefined;
  if (i < 0 && !s) return;
  const before = i >= 0 ? Z.hp[i] : (s as Soldier).hp;
  if (i >= 0) strike(i, dmg, atk, false, by.s);
  else if (s) uDamage(s, dmg, atk, by.s.f);
  const left = i >= 0 ? (row(q.key) >= 0 ? Z.hp[row(q.key)] : 0) : Math.max(0, (s as Soldier).hp);
  splash('hit', by, q.x, q.y, q.z, before - Math.max(0, left));
  if (by.id === 'QE' && !quiet) mark(by, q);
}
function mark(by: Member, q: Foe): void {
  const { full, lasts } = TIDE.crown;
  const now = TIDES.time;
  const m = TIDES.marks.get(q.key);
  const n = m && m.until > now ? m.n : 0;
  if (n < full) {
    TIDES.marks.set(q.key, { n: n + 1, until: now + lasts });
    splash('mark', by, q.x, q.y, q.z, n + 1);
    return;
  }
  TIDES.marks.delete(q.key);
  cast('backflow', by, q.x, q.z, 0, { loose: true, size: TIDE.crown.r });
}
