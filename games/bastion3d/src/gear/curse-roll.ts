// Rolling a curse onto a dropped item (data/curses.ts) and scaling cursed affixes. No DOM, no sim state.
import type { Rng } from '@wc3dev/core';
import { AFFIX } from '../data/affixes.ts';
import { CURSE_KEYS, CURSED, type CurseKey } from '../data/curses.ts';
import { Q } from '../data/quality.ts';
import type { Gear } from './gear.ts';

/** Multiplies g's affix values by f (rounded to each affix's step). */
export function curseScale(g: Gear, f: number): void {
  for (const a of g.aff) a.v = Math.max(AFFIX[a.k].step, Math.round((a.v * f) / AFFIX[a.k].step) * AFFIX[a.k].step);
}

/** A purple or orange drop may turn cursed (one draw for those): affixes × CURSED.mult and a random curse. */
export function curseRoll(g: Gear, r: Rng): void {
  if (g.q < Q.purple || r() >= CURSED.odds) return;
  g.curse = CURSE_KEYS[Math.floor(r() * CURSE_KEYS.length)] as CurseKey;
  curseScale(g, CURSED.mult);
}
