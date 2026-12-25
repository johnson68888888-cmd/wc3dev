// Who is under the pointer now: whoever a click would select wears a faint ring before it (units/ring-view.ts).
import type { Soldier } from '../units/units.ts';

/** `id`: the zombie's, else -1. Set by controls.ts with the cursor. */
export const POINTED: { s: Soldier | null; id: number } = { s: null, id: -1 };
