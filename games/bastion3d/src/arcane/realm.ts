// What goes on in the arcane court's fight besides the fighters: what has happened, what is in flight, what is still to
// come, what burns on the ground. Plain data only, stepped by the game's own clock.

import type { P3 } from '../sky/act-kit.ts';
import type { By } from '../sky/war.ts';

/** What a sign shows (signs-show.ts and its fellows). */
export type SignKind = string;
/** Something that happened, drawn from its age. `path`: x, y, z triples. */
export interface Sign {
  readonly kind: SignKind;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly at: number;
  readonly size: number;
  readonly seed: number;
  readonly path: readonly number[];
}
export type ShotKind =
  'star' | 'page' | 'feather' | 'cone' | 'thread' | 'ember' | 'icicle' | 'arrow' | 'boulder' | 'fireball' | 'shard';
export interface ArcaneShot {
  readonly kind: ShotKind;
  readonly by: By;
  /** The cast it belongs to: a cast lights one light at most. */
  readonly cast: number;
  readonly from: P3;
  to: P3;
  x: number;
  y: number;
  z: number;
  t: number;
  readonly life: number;
  /** Foe it follows until `lock` seconds before it lands; 0: a point. */
  mark: number;
  readonly lock: number;
  /** Metres its way is bent upwards and to the side. */
  readonly arc: number;
  readonly bend: number;
  readonly dmg: number;
  readonly splash: number;
  readonly seed: number;
  /** Goes on through whoever it strikes. */
  readonly through: boolean;
  readonly struck: Set<number>;
}
/** A blow still to come. It is void once its caster has fallen (`who` 0: independent of a caster). */
export interface Due {
  readonly at: number;
  readonly deed: string;
  readonly by: By;
  readonly cast: number;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly size: number;
  readonly dmg: number;
  readonly keys: readonly number[];
}
/** Ground that burns: a strip `long` metres along `yaw`, its middle at (x, z). */
export interface Strip {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly long: number;
  readonly half: number;
  readonly from: number;
  readonly until: number;
  next: number;
  readonly by: By;
  readonly cast: number;
  readonly dmg: number;
  readonly seed: number;
}
const LIFE = 8;
export const REALM = {
  time: 0,
  serial: 1,
  signs: [] as Sign[],
  shots: [] as ArcaneShot[],
  due: [] as Due[],
  strips: [] as Strip[],
  /** Pairings of two elements since the round began, those the passive repeated, shots stopped, life given. */
  pairs: 0,
  replays: 0,
  stopped: 0,
  healed: 0,
};
export const nextId = (): number => REALM.serial++;
export function sign(
  kind: SignKind,
  x: number,
  y: number,
  z: number,
  yaw = 0,
  size = 1,
  path: readonly number[] = [],
): void {
  REALM.signs.push({ kind, x, y, z, yaw, size, path, at: REALM.time, seed: (REALM.serial++ * 7) % 997 });
}
type Rest = Partial<Pick<Due, 'yaw' | 'size' | 'dmg' | 'keys'>>;
export function fallsDue(
  wait: number,
  deed: string,
  by: By,
  cast: number,
  x: number,
  z: number,
  more: Rest = {},
): void {
  REALM.due.push({ at: REALM.time + wait, deed, by, cast, x, z, yaw: 0, size: 1, dmg: 0, keys: [], ...more });
}
export function clearRealm(): void {
  for (const all of [REALM.signs, REALM.shots, REALM.due, REALM.strips]) all.length = 0;
  REALM.pairs = REALM.replays = REALM.stopped = REALM.healed = 0;
}
/** Nothing a fallen caster began still lands. */
export function voidOf(who: number): void {
  REALM.shots = REALM.shots.filter((s) => s.by.who !== who);
  REALM.due = REALM.due.filter((d) => d.by.who !== who);
  REALM.strips = REALM.strips.filter((s) => s.by.who !== who);
}
export function forgetSigns(): void {
  const { signs, time } = REALM;
  if (!signs.length || time - signs[0].at < LIFE) return;
  let kept = 0;
  for (let i = 0; i < signs.length; i++) if (time - signs[i].at < LIFE) signs[kept++] = signs[i];
  signs.length = kept;
}
