// Player priority (ai/touch.ts): marks the buildings and cells a command acts on, called by every command's apply.

import { BLD, footprint } from '../buildings/buildings.ts';
import { BDEF } from '../data/buildings.ts';
import type { Cmd } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { dropPlan } from './blueprint.ts';
import { playerDeputy } from './control-state.ts';
import { planAt } from './deputy-sites.ts';
import { ISSUE, touchMark } from './touch.ts';

export function markTouched(c: Cmd): void {
  const f = c.f ?? HUMAN;
  if (c.t === 'build') {
    if (ISSUE.ai) return;
    const fp = footprint(BDEF[c.key], c.x, c.z);
    touchMark(f, -1, fp.cells);
    if (f === HUMAN && playerDeputy().plans.length) {
      let i = planAt(fp.cx, fp.cz, BDEF[c.key].w);
      while (i >= 0) {
        dropPlan(i);
        i = planAt(fp.cx, fp.cz, BDEF[c.key].w);
      }
    }
  } else if (c.t === 'demolish') touchMark(f, c.id, BLD[c.id].cells);
  else if (c.t === 'repair') for (const id of c.ids) touchMark(f, id);
  else if ('id' in c) touchMark(f, c.id);
}
