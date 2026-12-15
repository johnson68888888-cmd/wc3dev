// The horde commander's commands (ai/horde.ts issues them unlogged, as the horde faction): pick a side for the wave
// being planned, or send a holding squad in. Only the horde faction may issue them (sim/command-guard.ts).

import { LAYER } from '../scenario/layer-gen.ts';
import { E, EV } from '../sim/events.ts';
import { why } from '../sim/reason.ts';
import { HOLD } from '../zombies/squads.ts';
import { Z, ZSTATE } from '../zombies/zombies.ts';
import { horde } from './horde-state.ts';

export type HordeCmd = { t: 'horde'; op: 'pick'; side: number } | { t: 'horde'; op: 'charge'; sq: number };

/** Sides waves may come from on this map (a hand-made map may close some). */
export const openSides = (): readonly number[] => LAYER.doc?.waveSides ?? [0, 1, 2, 3];

export function hordeCheck(c: HordeCmd): string {
  const h = horde();
  if (!h) return why('notYours');
  if (c.op === 'pick') return openSides().includes(c.side) && !h.picks.includes(c.side) ? '' : why('badSide');
  return Number.isInteger(c.sq) && h.sq[c.sq]?.hold ? '' : why('badSquad');
}

export function hordeApply(c: HordeCmd): void {
  const h = horde();
  if (!h) return;
  if (c.op === 'pick') {
    h.picks.push(c.side);
    return;
  }
  const s = h.sq[c.sq];
  s.hold = false;
  HOLD[c.sq + 1] = -1;
  let n = 0;
  let x = 0;
  let z = 0;
  for (let i = 0; i < Z.n; i++)
    if (Z.sq[i] === c.sq + 1 && Z.state[i] !== ZSTATE.dying) {
      x += Z.x[i];
      z += Z.z[i];
      n++;
    }
  if (n) EV.emit(E.hordeCharge, x / n, 0, z / n, s.side, n);
}
