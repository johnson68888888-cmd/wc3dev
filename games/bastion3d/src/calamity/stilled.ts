// Who is held while the awakened widow dances.
import { WALTZ } from '../data/calamity-waltz.ts';
import type { Soldier } from '../units/units.ts';
import { HUNTERS } from './calamity.ts';
import type { Prey } from './prey.ts';
import { waltzing } from './waltz-acts.ts';
import { PaleWidow } from './widow.ts';

/** Whether a man stands in stopped time now; undefined while time runs for all. */
export function stilled(): ((s: Soldier) => boolean) | undefined {
  const m = HUNTERS.find((h): h is PaleWidow => h instanceof PaleWidow && waltzing(h));
  if (!m || m.t < WALTZ.stops || m.t >= WALTZ.runs) return undefined;
  const held = new Set(m.drinks.map((p: Prey) => p.s));
  return (s) => s.daze > 0 && held.has(s);
}
