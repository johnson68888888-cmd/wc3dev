// How heavy each body is. Two that overlap share the room by weight, and a throw carries the heavy less far.
import { type GuardId, guardOf } from './hall-posts.ts';
import { hostType } from './legion.ts';
import { isGiant, lordOf } from './lords.ts';
import { UDEF, type UnitDef, type UnitKey } from './units.ts';
import { ZT, ZTYPE } from './zombies.ts';

/** Classes of weight, lightest first. The hot loops pass the class, an integer, so that no double is boxed. */
export const HEFT = { light: 0, melee: 1, hero: 2, heavy: 3, iron: 4, giant: 5 } as const;
/** Classes of the guards of the great halls, wild or hired. */
const GUARD_HEFT: Readonly<Record<GuardId, number>> = {
  QE: HEFT.giant,
  T1: HEFT.iron,
  PB: HEFT.light,
  HB: HEFT.melee,
  C2: HEFT.heavy,
  JA: HEFT.melee,
  U01: HEFT.heavy,
  U02: HEFT.melee,
  U03: HEFT.melee,
  U04: HEFT.light,
  U05: HEFT.iron,
  U06: HEFT.heavy,
  U07: HEFT.giant,
  U08: HEFT.iron,
  J2: HEFT.giant,
  J3: HEFT.giant,
  M33: HEFT.giant,
  K24: HEFT.giant,
  N01: HEFT.giant,
  N02: HEFT.giant,
  V12: HEFT.giant,
  V13: HEFT.giant,
  R01: HEFT.giant,
  R21: HEFT.iron,
  R22: HEFT.iron,
  R25: HEFT.iron,
  coffin: HEFT.giant,
  'arc-U01': HEFT.light,
  'arc-U02': HEFT.light,
  'arc-U03': HEFT.light,
  'arc-U04': HEFT.light,
  'arc-U05': HEFT.heavy,
  'arc-U06': HEFT.light,
  'arc-E01S': HEFT.heavy,
  'arc-E02R': HEFT.heavy,
  'arc-E03R': HEFT.iron,
  'arc-E04R': HEFT.heavy,
  'arc-E05R': HEFT.heavy,
  'arc-F1': HEFT.giant,
  'arc-S03A': HEFT.giant,
  'arc-S07': HEFT.giant,
};
/** Weight of each class. */
const WEIGHT = [1, 2, 2.5, 4, 5, 40] as const;
/** At this many times the other's weight a body does not give way at all. */
const FIRM = 4;
/** A throw is divided by weight to this power. */
const THROW_BY = 0.3;

const KIND = Uint8Array.from(ZT, (_, k) => (k === ZTYPE.boss ? HEFT.giant : k === ZTYPE.fat ? HEFT.heavy : HEFT.light));

function classOf(d: UnitDef): number {
  if (d.guest) return GUARD_HEFT[d.guest.id];
  if (d.hero) return d.key === 'iron' ? HEFT.iron : HEFT.hero;
  if (isGiant(d.key)) return HEFT.giant;
  return d.melee && !d.summon ? HEFT.melee : HEFT.light;
}

/** Class of each unit kind (a table: the army looks it up for every neighbour, every step). */
export const UNIT_HEFT = Object.fromEntries(Object.values(UDEF).map((d) => [d.key, classOf(d)])) as Record<
  UnitKey,
  number
>;

export const heftOf = (d: UnitDef): number => UNIT_HEFT[d.key];

export function zombieHeft(type: number, rank: number, host: number): number {
  if (host) return hostType(host)?.boss ? HEFT.giant : HEFT.heavy;
  const id = guardOf(rank);
  if (id) return GUARD_HEFT[id];
  return rank && lordOf(rank) ? HEFT.giant : KIND[type];
}

export const HEFTS = WEIGHT.length;
/** [own * HEFTS + other]: the part of an overlap the first backs out of; the other one takes the rest. */
export const YIELD = Float64Array.from(WEIGHT.flatMap((own) => WEIGHT.map((other) => yieldTo(own, other))));
function yieldTo(own: number, other: number): number {
  if (own >= other * FIRM) return 0;
  return other >= own * FIRM ? 1 : other / (own + other);
}

/** What is left of a throw on a body of class `heft`. */
export const throwShare = (heft: number): number => WEIGHT[heft] ** -THROW_BY;
