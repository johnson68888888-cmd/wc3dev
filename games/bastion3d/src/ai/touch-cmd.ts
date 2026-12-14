// Player priority (ai/touch.ts): marks the buildings and cells a command acts on, called by every command's apply.

import { BLD, footprint } from '../buildings/buildings.ts';
import { BDEF } from '../data/buildings.ts';
import { FACTION } from '../data/factions.ts';
import type { Cmd } from '../sim/commands.ts';
import { touchMark } from './touch.ts';

export function markTouched(c: Cmd): void {
  const f = c.f ?? FACTION.player;
  if (c.t === 'build') touchMark(f, -1, footprint(BDEF[c.key], c.x, c.z).cells);
  else if (c.t === 'demolish') touchMark(f, c.id, BLD[c.id].cells);
  else if (c.t === 'repair') for (const id of c.ids) touchMark(f, id);
  else if ('id' in c) touchMark(f, c.id);
}
