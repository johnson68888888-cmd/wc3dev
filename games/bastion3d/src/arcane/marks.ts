// What the elements leave on a foe, and what two of them make of each other. A frost mark is spent by the first bolt or
// flame that reaches it; each pairing lights one of the master's six lights, and the sixth repeats the last one.
import { ECHO, FROST_LASTS, isLord, LIGHTS } from '../data/arcane.ts';
import type { P3 } from '../sky/act-kit.ts';
import { blast, nearest } from '../sky/blows.ts';
import type { By } from '../sky/war.ts';
import { daze, foe, slow } from '../units/foes.ts';
import { groundY } from '../world/heights.ts';
import { DEEDS } from './acts.ts';
import { fallsDue, REALM, sign } from './realm.ts';
import { MAGES } from './roster.ts';

export type Pair = 'conduct' | 'steam';
/** Second each foe's frost thaws. */
export const FROST = new Map<number, number>();
/** Layers of embers and of the arbiter's seals on a foe, and until when. */
export const EMBERS = new Map<number, { n: number; until: number }>();
export const SEALS = new Map<number, { n: number; until: number }>();
export function clearMarks(): void {
  FROST.clear();
  EMBERS.clear();
  SEALS.clear();
  WELLS.length = 0;
}
export const frosted = (key: number): boolean => (FROST.get(key) ?? 0) > REALM.time;
export function chill(key: number, seconds = 2.5): void {
  FROST.set(key, REALM.time + FROST_LASTS);
  slow(key, seconds, 0.55);
}
/** One more layer, up to `most`; returns how many there are. */
export function layer(all: typeof EMBERS, key: number, most: number, by = 1): number {
  const was = all.get(key);
  const n = Math.min(most, (was && was.until > REALM.time ? was.n : 0) + by);
  all.set(key, { n, until: REALM.time + 8 });
  return n;
}
export const layers = (all: typeof EMBERS, key: number): number => {
  const l = all.get(key);
  return l && l.until > REALM.time ? l.n : 0;
};
/** Places where the towers hand each other their spells: the springs' ground. */
export const WELLS: { x: number; z: number; r: number; f: number; on: boolean; fed: number; cast: number }[] = [];
export const wellAt = (f: number, x: number, z: number): (typeof WELLS)[number] | undefined =>
  WELLS.find((w) => w.on && w.f === f && Math.hypot(w.x - x, w.z - z) <= w.r);

function burst(kind: Pair, by: By, at: P3, size: number, dmg: number): void {
  sign(kind, at[0], at[1], at[2], 0, size);
  blast(by, at[0], at[2], size, dmg, {
    rim: 0.6,
    push: kind === 'steam' ? 2.2 : 0,
    stun: kind === 'conduct' ? 0.7 : 0,
  });
}
/** Lightning or fire reaches `key`: true when it met frost there, which is gone now whoever comes next. */
export function pair(kind: Pair, by: By, key: number, dmg: number, cast: number): boolean {
  const q = foe(key);
  if (!q || !frosted(key)) return false;
  FROST.delete(key);
  burst(kind, by, [q.x, groundY(q.x, q.z) + q.y, q.z], 3, dmg);
  REALM.pairs++;
  kindle(kind, by, cast);
  return true;
}
/** One cast lights one light, however many it struck. */
function kindle(kind: Pair, by: By, cast: number): void {
  for (const w of WELLS) {
    if (w.f !== by.f || w.cast === cast || by.who) continue;
    w.cast = cast;
    w.fed++;
  }
  for (const m of MAGES) {
    if (!isLord(m.id) || m.f !== by.f || m.down || m.ghost || m.lit === cast) continue;
    m.lit = cast;
    m.last = kind;
    m.lights++;
    if (m.lights < LIGHTS) continue;
    m.lights = 0;
    sign('six', m.x, groundY(m.x, m.z) + m.kin.high, m.z, m.yaw, m.kin.tall);
    fallsDue(0.7, 'replay', m.by, 0, m.x, m.z, { dmg: m.dmg * 3, keys: [kind === 'steam' ? 1 : 0] });
  }
}
/** The passive: the last pairing again, great, on whoever is nearest. It is nobody's cast and feeds nothing. */
DEEDS.replay = ({ by, x, z, dmg, keys }) => {
  const q = foe(nearest(by, x, z, 26));
  if (!q) return;
  REALM.replays++;
  const kind: Pair = keys[0] ? 'steam' : 'conduct';
  sign('replay', q.x, groundY(q.x, q.z), q.z, 0, 6, [x, groundY(x, z) + 4, z]);
  burst(kind, by, [q.x, groundY(q.x, q.z) + 1, q.z], 6, dmg);
};
export const ownShield = (whole: number): number => whole * ECHO.shield;
/** A bolt's own blow on `key`: whoever is no boss stands still for a moment. */
export const hexJolt = (key: number, seconds: number): boolean => daze(key, seconds);
