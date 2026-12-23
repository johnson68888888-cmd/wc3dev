// What a calamity's blows leave on each body: they count up, are forgotten, and are spent by the blow that calls them
// in.
import { TOLL } from '../data/calamity-emperor.ts';
import { BLOOD_PACT } from '../data/calamity-widow.ts';
import { ARENA } from './arena.ts';
import { alivePrey, type Prey } from './prey.ts';

interface Mark {
  p: Prey;
  n: number;
  at: number;
}
const keyOf = (p: Prey): object => p.s ?? p.b ?? p;
class MarkBook {
  private readonly marks = new Map<object, Mark>();
  private readonly full: number;
  private readonly lasts: number;
  constructor({ full, lasts }: { full: number; lasts: number }) {
    this.full = full;
    this.lasts = lasts;
  }
  add(p: Prey): void {
    const old = this.marks.get(keyOf(p));
    const n = old && ARENA.time - old.at < this.lasts ? old.n : 0;
    this.marks.set(keyOf(p), { p, n: Math.min(this.full, n + 1), at: ARENA.time });
  }
  /** Takes a full count off p; false when it was not full. */
  spend(p: Prey): boolean {
    const own = this.marks.get(keyOf(p));
    if (!own || own.n < this.full || ARENA.time - own.at > this.lasts) return false;
    return this.marks.delete(keyOf(p));
  }
  /** Every body that carries a mark now. */
  all(): Mark[] {
    for (const [k, m] of this.marks) if (!alivePrey(m.p) || ARENA.time - m.at > this.lasts) this.marks.delete(k);
    return [...this.marks.values()];
  }
  forget(): void {
    this.marks.clear();
  }
}
/** The strokes of the bone emperor, and the widow's pact. */
export const TOLLS: MarkBook = new MarkBook(TOLL);
export const PACTS: MarkBook = new MarkBook(BLOOD_PACT);
