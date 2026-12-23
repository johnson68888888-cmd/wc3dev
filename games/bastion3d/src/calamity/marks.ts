// The strokes the bone emperor has left on each body: they count up, are forgotten, and are spent by the blow that
// breaks it.
import { TOLL } from '../data/calamity-emperor.ts';
import { ARENA } from './arena.ts';
import { alivePrey, type Prey } from './prey.ts';

export interface Mark {
  p: Prey;
  n: number;
  at: number;
}
const marks = new Map<object, Mark>();
const keyOf = (p: Prey): object => p.s ?? p.b ?? p;

export function markPrey(p: Prey): void {
  const old = marks.get(keyOf(p));
  const n = old && ARENA.time - old.at < TOLL.lasts ? old.n : 0;
  marks.set(keyOf(p), { p, n: Math.min(TOLL.full, n + 1), at: ARENA.time });
}
/** Takes a full count off p; false when it was not full. */
export function spendMarks(p: Prey): boolean {
  const own = marks.get(keyOf(p));
  if (!own || own.n < TOLL.full || ARENA.time - own.at > TOLL.lasts) return false;
  return marks.delete(keyOf(p));
}
/** Every body that carries a mark now. */
export function marked(): Mark[] {
  for (const [k, m] of marks) if (!alivePrey(m.p) || ARENA.time - m.at > TOLL.lasts) marks.delete(k);
  return [...marks.values()];
}
export const forgetMarks = (): void => marks.clear();
