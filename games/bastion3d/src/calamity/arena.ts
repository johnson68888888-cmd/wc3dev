// The calamities' clock and records: what has happened, where, and when it was cut short, and every blow that is still
// to come. All of it is plain data, so a match can be saved in the middle of a move. No drawing here.
import { as, HAND, type Hand } from './hand.ts';
import { LENS, type Lens } from './lens.ts';
import type { OmenKind } from './omen-kinds.ts';
import { type Actor, actorOf } from './roll.ts';

/** One thing to be drawn from its age, in the metres of its lens. `path` as the kind needs it. */
export interface Omen {
  kind: OmenKind;
  /** Which wind-up this contact ends when more than one calamity is fighting. */
  maker?: number;
  lens: Lens;
  x: number;
  y: number;
  z: number;
  yaw: number;
  at: number;
  size: number;
  seed: number;
  path: readonly number[];
  /** When its maker was broken off before it was done. */
  cut?: number;
}
/** A blow that lands later: which deed, whose hand, and what it needs to know. */
interface Late {
  at: number;
  do: string;
  hand: Hand;
  args: unknown[];
}
/** Somebody off the ground: since when, how high (world metres), and for how long he is held there. */
export interface Lift {
  at: number;
  high: number;
  hangs?: number;
}
/** What strokes have left on a body, by its key. */
export interface Mark {
  key: number;
  n: number;
  at: number;
}
const LIFE = 9;
export const ARENA = {
  time: 0,
  omens: [] as Omen[],
  due: [] as Late[],
  lifts: new Map<number, Lift>(),
  tolls: new Map<number, Mark>(),
  pacts: new Map<number, Mark>(),
  dealt: 0,
  felled: 0,
  healed: 0,
  serial: 1,
  /** The next actor's number. */
  next: 1,
};
/** Something that can be done later; `by` is whoever called for it, as he is then. */
export interface LateDeed<B, A extends unknown[]> {
  readonly name: string;
  readonly run: (by: B, ...args: A) => void;
}
const DEEDS = new Map<string, LateDeed<never, unknown[]>>();
/** Names a deed, once, as its module loads: a save knows it by that name. Its arguments must be plain data. */
export function deed<B, A extends unknown[]>(name: string, run: (by: B, ...args: A) => void): LateDeed<B, A> {
  if (DEEDS.has(name)) throw Error(`Two deeds are called ${name}`);
  const d = { name, run };
  DEEDS.set(name, d as unknown as LateDeed<never, unknown[]>);
  return d;
}
/** Does `d` in `wait` seconds unless `by` is broken off; without `by` nothing calls it off. */
export function after<B extends Actor | undefined, A extends unknown[]>(
  by: B,
  wait: number,
  d: LateDeed<B, A>,
  ...args: A
): void {
  ARENA.due.push({ at: ARENA.time + wait, do: d.name, hand: { ...HAND, who: by?.who ?? 0, lens: LENS }, args });
}
export function callOff(by: Actor): void {
  ARENA.due = ARENA.due.filter((s) => s.hand.who !== by.who);
}
/** Does what has fallen due, in the order it was called for. */
export function runDue(): void {
  const due = ARENA.due.filter((s) => s.at <= ARENA.time);
  if (!due.length) return;
  ARENA.due = ARENA.due.filter((s) => s.at > ARENA.time);
  for (const { hand, do: name, args } of due) {
    const by = hand.who ? actorOf(hand.who) : undefined;
    if (hand.who && !by) continue;
    const run = (): void => DEEDS.get(name)?.run(by as never, ...args);
    // it may have been called for through another lens than its caller has now
    if (by?.within) as({ ...hand, lens: by.hand.lens }, () => by.within?.(hand.lens, run));
    else as(hand, run);
  }
}
/** The fight goes by the clock of the match. */
export function setClock(now: number): void {
  ARENA.time = now;
}
export function clearArena(): void {
  Object.assign(ARENA, { omens: [], due: [], dealt: 0, felled: 0, healed: 0 });
  for (const m of [ARENA.lifts, ARENA.tolls, ARENA.pacts]) m.clear();
}
export function omen(
  kind: OmenKind,
  x: number,
  y: number,
  z: number,
  yaw: number,
  size: number,
  path: readonly number[] = [],
): Omen {
  const o: Omen = { kind, lens: LENS, x, y, z, yaw, size, path, at: ARENA.time, seed: (ARENA.serial++ * 7) % 997 };
  if (HAND.who) o.maker = HAND.who;
  ARENA.omens.push(o);
  return o;
}
export function forgetOmens(): void {
  if (ARENA.omens.some((o) => ARENA.time - o.at >= LIFE))
    ARENA.omens = ARENA.omens.filter((o) => ARENA.time - o.at < LIFE);
}
