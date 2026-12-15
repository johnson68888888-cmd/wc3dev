// The player's command for the build deputy: switch, reserve, style and idle return delay. Logged
// like any player command, so a replay switches it at the same step.

import {
  DEPUTY,
  DEPUTY_LEVELS,
  DEPUTY_STYLE,
  type DeputyLevel,
  type DeputyStyle,
  PRIVATE_GOLD,
  RETURN_TIMES,
  type ReturnTime,
} from '../data/ai.ts';
import { why } from '../sim/reason.ts';
import { syncControl } from './control.ts';
import { playerDeputy } from './control-state.ts';

export interface DeputyCmd {
  t: 'deputy';
  on?: boolean;
  /** index into DEPUTY.keeps */
  keep?: number;
  style?: DeputyStyle;
  level?: DeputyLevel;
  reserve?: number;
  delay?: ReturnTime;
}

export function deputyCheck(c: DeputyCmd): string {
  if (c.level !== undefined && !DEPUTY_LEVELS.includes(c.level)) return why('badLevel');
  if (c.reserve !== undefined && !(PRIVATE_GOLD as readonly number[]).includes(c.reserve)) return why('badKeep');
  if (c.delay !== undefined && !RETURN_TIMES.includes(c.delay)) return why('badDelay');
  if (c.keep !== undefined && !(Number.isInteger(c.keep) && c.keep >= 0 && c.keep < DEPUTY.keeps.length))
    return why('badKeep');
  return c.style !== undefined && !Object.hasOwn(DEPUTY_STYLE, c.style) ? why('badStyle') : '';
}

/** Applies the fields given; switching off forgets the ruins it meant to rebuild. */
export function deputyApply(c: DeputyCmd): void {
  const d = playerDeputy();
  if (c.on !== undefined && d.on !== c.on) {
    d.on = c.on;
    syncControl();
  }
  if (c.level !== undefined) d.level = c.level;
  if (c.reserve !== undefined) d.reserve = c.reserve;
  if (c.delay !== undefined) d.delay = c.delay;
  if (c.keep !== undefined) d.keep = c.keep;
  if (c.style !== undefined) d.style = c.style;
  if (!d.on) d.ruins.length = 0;
}
