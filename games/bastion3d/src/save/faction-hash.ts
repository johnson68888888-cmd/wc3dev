// State hash of the AI factions (save/state-hash.ts): brain memory, touches, the build deputy and, when on, the horde
// commander with each zombie's squad.

import type { Hasher } from '@wc3dev/core';
import { FACTION } from '../data/factions.ts';
import { G } from '../sim/game-state.ts';
import { Z } from '../zombies/zombies.ts';

/** AI state per faction: brain memory, the touch record, the build deputy and its ruins, the horde commander. */
export function factionsHash(h: Hasher): void {
  for (const f of G.factions) {
    h.num(f.mem.thinks).num(f.mem.lastAct).num(f.mem.lastTarget);
    h.num(f.touch.step).num(f.touch.ids.length).num(f.touch.cells.length);
    for (const id of f.touch.ids) h.num(id);
    for (const c of f.touch.cells) h.num(c);
    const d = f.deputy;
    if (!d) continue;
    h.num(d.on ? 1 : 0)
      .str(d.style)
      .num(d.keep)
      .num(d.ruins.length);
    for (const r of d.ruins) h.num(r.id).num(r.t);
  }
  hordeHash(h);
}

/** The horde commander, when on: what it saw, its picks and squads, and each zombie's squad. */
function hordeHash(h: Hasher): void {
  const c = G.factions[FACTION.horde].horde;
  if (!c) return;
  h.num(c.last).num(c.seen.length).num(c.picks.length);
  for (const v of c.seen) h.num(v);
  for (const s of c.picks) h.num(s);
  for (const q of c.sq)
    h.num(q.side)
      .num(q.hold ? 1 : 0)
      .num(q.rally)
      .num(q.t);
  h.arr(Z.sq, Z.n);
}
