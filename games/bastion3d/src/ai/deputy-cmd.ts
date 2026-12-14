// The player's command for the build deputy: switch it on or off, pick the reserve it keeps and its style. Logged
// like any player command, so a replay switches it at the same step.

import { DEPUTY, DEPUTY_STYLE, type DeputyStyle } from '../data/ai.ts';
import { FACTION } from '../data/factions.ts';
import { G } from '../sim/game-state.ts';
import { why } from '../sim/reason.ts';
import type { Deputy } from './faction-state.ts';

export interface DeputyCmd {
  t: 'deputy';
  on?: boolean;
  /** index into DEPUTY.keeps */
  keep?: number;
  style?: DeputyStyle;
}

/** The player's deputy (its faction always has one). */
export const playerDeputy = (): Deputy => G.factions[FACTION.player].deputy as Deputy;

export function deputyCheck(c: DeputyCmd): string {
  if (c.keep !== undefined && !(Number.isInteger(c.keep) && c.keep >= 0 && c.keep < DEPUTY.keeps.length))
    return why('badKeep');
  return c.style !== undefined && !(c.style in DEPUTY_STYLE) ? why('badStyle') : '';
}

/** Applies the fields given; switching off forgets the ruins it meant to rebuild. */
export function deputyApply(c: DeputyCmd): void {
  const d = playerDeputy();
  if (c.on !== undefined) d.on = c.on;
  if (c.keep !== undefined) d.keep = c.keep;
  if (c.style !== undefined) d.style = c.style;
  if (!d.on) d.ruins.length = 0;
}
