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
import { freshArmy } from './army-state.ts';
import { pilotApply, syncControl } from './control.ts';
import { heroPilot, playerDeputy } from './control-state.ts';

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
  const wasOn = d.on;
  const old = d.army;
  if (c.on !== undefined) d.on = c.on;
  else if (c.level === 4) d.on = true;
  if (c.level !== undefined) d.level = c.level;
  if (d.on && d.level === 4 && !old) {
    d.reviewing = false;
    d.army = freshArmy(heroPilot().on);
    d.scope = 'all';
    pilotApply({ t: 'heroPilot', on: true });
  } else if (old && (!d.on || d.level !== 4)) {
    d.army = null;
    d.scope = 'buildings';
    pilotApply({ t: 'heroPilot', on: old.previous });
  }
  if (wasOn !== d.on || old !== d.army) syncControl();
  if (c.reserve !== undefined) d.reserve = c.reserve;
  if (c.delay !== undefined) d.delay = c.delay;
  if (c.keep !== undefined) d.keep = c.keep;
  if (c.style !== undefined) d.style = c.style;
  if (!d.on) d.ruins.length = 0;
}
