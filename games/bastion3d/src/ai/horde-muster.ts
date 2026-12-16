// Count only troops physically at their own door. A partial group leaves on timeout, nest loss or wave start.
import { BLD } from '../buildings/buildings.ts';
import { TROOPS as T } from '../data/horde-buildings.ts';
import { G } from '../sim/game-state.ts';
import { cellX, cellZ } from '../world/grid.ts';
import { SQUADS } from '../zombies/squads.ts';
import { Z, ZSTATE } from '../zombies/zombies.ts';
import type { Horde } from './faction-state.ts';
import { HORDE_F } from './horde-state.ts';
import { issue } from './issue.ts';

const at = new Uint8Array(256);

function countReady(h: Horde): void {
  at.fill(0);
  for (let i = 0; i < Z.n; i++) {
    const q = Z.sq[i];
    if (q <= SQUADS || Z.state[i] === ZSTATE.dying) continue;
    const s = h.sq[q - 1];
    if (s.hold && (Z.x[i] - cellX(s.rally)) ** 2 + (Z.z[i] - cellZ(s.rally)) ** 2 <= T.rallyR ** 2) at[q]++;
  }
}

/** Nest squads leave as a group, on timeout or nest loss; any still held when no wave is being gathered (the wave
 *  started, or a raid between waves) charge at once. */
export function musterStep(h: Horde): void {
  countReady(h);
  for (let q = SQUADS; q < h.sq.length; q++) {
    const s = h.sq[q];
    if (!s.hold || s.nest === undefined) continue;
    const ready = at[q + 1] >= T.group || (s.t >= 0 && G.time - s.t >= T.wait);
    if (ready || !BLD[s.nest].alive || G.wave >= h.prepared) issue({ t: 'horde', op: 'charge', sq: q, f: HORDE_F });
  }
  if (G.wave >= h.prepared) h.prepared = 0;
}
