// What a calamity's blows leave on each body: they count up, are forgotten, and are spent by the blow that calls them
// in.
import { TOLL } from '../data/calamity-emperor.ts';
import { BLOOD_PACT } from '../data/calamity-widow.ts';
import { houseOf, soldierOf } from '../units/foes.ts';
import { ARENA, type Mark } from './arena.ts';
import type { Prey } from './prey.ts';

class MarkBook {
  private readonly of: () => Map<number, Mark>;
  private readonly full: number;
  private readonly lasts: number;
  constructor(of: () => Map<number, Mark>, { full, lasts }: { full: number; lasts: number }) {
    this.of = of;
    this.full = full;
    this.lasts = lasts;
  }
  add({ key }: Prey): void {
    const old = this.of().get(key);
    const n = old && ARENA.time - old.at < this.lasts ? old.n : 0;
    this.of().set(key, { key, n: Math.min(this.full, n + 1), at: ARENA.time });
  }
  /** Takes a full count off p; false when it was not full. */
  spend({ key }: Prey): boolean {
    const own = this.of().get(key);
    if (!own || own.n < this.full || ARENA.time - own.at > this.lasts) return false;
    return this.of().delete(key);
  }
  private spent({ key, at }: Mark): boolean {
    return ARENA.time - at > this.lasts || !(soldierOf(key) ?? houseOf(key));
  }
  /** Every body that carries a mark now. */
  all(): Mark[] {
    return [...this.of().values()].filter((m) => !this.spent(m));
  }
  /** Lets go of the dead and of what is too old. */
  forget(): void {
    for (const m of this.of().values()) if (this.spent(m)) this.of().delete(m.key);
  }
  clear(): void {
    this.of().clear();
  }
}
/** The strokes of the bone emperor, and the widow's pact. */
export const TOLLS: MarkBook = new MarkBook(() => ARENA.tolls, TOLL);
export const PACTS: MarkBook = new MarkBook(() => ARENA.pacts, BLOOD_PACT);
