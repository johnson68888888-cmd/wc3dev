// Count only troops physically at their own door. A partial group leaves on timeout, nest loss or wave start.

import { BLD } from '../buildings/buildings.ts';
import { TROOPS as T } from '../data/horde-buildings.ts';
import { INDUSTRY as I } from '../data/horde-industry.ts';
import { hostType } from '../data/legion.ts';
import { G } from '../sim/game-state.ts';
import { cellX, cellZ } from '../world/grid.ts';
import { SQUADS } from '../zombies/squads.ts';
import { Z, ZSTATE, zRowOf } from '../zombies/zombies.ts';
import type { Horde } from './faction-state.ts';
import { HORDE_F, hordeTier } from './horde-state.ts';
import { issue } from './issue.ts';

const waiting = (s: Horde['sq'][number]) => s.hold && s.nest !== undefined;
const at = new Uint8Array(65536);

function countReady(h: Horde): void {
  at.fill(0, 0, h.sq.length + 1);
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
  if (!h.sq.some(waiting)) {
    if (G.wave >= h.prepared) h.prepared = 0;
    return;
  }
  countReady(h);
  for (let q = SQUADS; q < h.sq.length; q++) {
    const s = h.sq[q];
    if (!s.hold || s.nest === undefined) continue;
    const limit = waitTime(h, q, BLD[s.nest].host);
    const ready = at[q + 1] >= T.group || (s.t >= 0 && G.time - s.t >= limit);
    if (ready || !BLD[s.nest].alive || G.finalSpawned || (!BLD[s.nest].host && G.wave >= h.prepared))
      issue({ t: 'horde', op: 'charge', sq: q, f: HORDE_F });
  }
  if (G.wave >= h.prepared) h.prepared = 0;
}

function waitTime(h: Horde, q: number, host?: number) {
  if (!hostType(host ?? 0)?.boss) return T.wait;
  const leader = h.industry.live.map((id) => (id ? zRowOf(id, -1) : -1)).find((i) => i >= 0 && Z.sq[i] === q + 1);
  if (leader === undefined) return 0;
  if (h.industry.live.filter(Boolean).length > 1) return I.parade;
  if (G.nextWave >= G.time && G.nextWave - G.time <= I.rendezvous) return I.parade;
  return I.convene[hordeTier()];
}
