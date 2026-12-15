// The player's command for the build deputy: switch, reserve, style and idle return delay. Logged
// like any player command, so a replay switches it at the same step.

import { DEPUTY, DEPUTY_STYLE, type DeputyStyle, RETURN_TIMES, type ReturnTime } from '../data/ai.ts';
import { why } from '../sim/reason.ts';
import { syncControl } from './control.ts';
import { playerDeputy } from './control-state.ts';

export interface DeputyCmd {
  t: 'deputy';
  on?: boolean;
  /** index into DEPUTY.keeps */
  keep?: number;
  style?: DeputyStyle;
  delay?: ReturnTime;
}

export function deputyCheck(c: DeputyCmd): string {
  if (c.delay !== undefined && !RETURN_TIMES.includes(c.delay)) return why('badDelay');
  if (c.keep !== undefined && !(Number.isInteger(c.keep) && c.keep >= 0 && c.keep < DEPUTY.keeps.length))
    return why('badKeep');
  return c.style !== undefined && !(c.style in DEPUTY_STYLE) ? why('badStyle') : '';
}

/** Applies the fields given; switching off forgets the ruins it meant to rebuild. */
export function deputyApply(c: DeputyCmd): void {
  const d = playerDeputy();
  if (c.on !== undefined && d.on !== c.on) {
    d.on = c.on;
    syncControl();
  }
  if (c.delay !== undefined) d.delay = c.delay;
  if (c.keep !== undefined) d.keep = c.keep;
  if (c.style !== undefined) d.style = c.style;
  if (!d.on) d.ruins.length = 0;
}
