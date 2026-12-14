// Rubble heaps: a destroyed building (not a wall) blocks its cells according to G.rules.rubble (off / short / normal /
// permanent). Sim only; the look is rubble-view.ts.

import { RUBBLE_SEC } from '../data/rules.ts';
import { G } from '../sim/game-state.ts';
import { CELL, FLOW, gBld, gBlock, LAYOUT } from '../world/grid.ts';
import type { Building } from './buildings.ts';

/** Blocks b's (just vacated) cells with its heap unless G.rules.rubble is 'off' (instant rebuild). */
export function leaveRubble(b: Building): void {
  if (b.def.wall) return;
  const life = RUBBLE_SEC[G.rules.rubble];
  if (life <= 0) return;
  b.rubble = life;
  for (const c of b.cells) {
    gBlock[c] = CELL.rubble;
    gBld[c] = b.id;
  }
}

/** Ages the heaps; a heap that ran out frees its cells (the flow field re-reads them). */
export function rubbleStep(blds: readonly Building[], dt: number): void {
  for (let i = 0; i < blds.length; i++) {
    const b = blds[i];
    if (b.rubble <= 0 || !Number.isFinite(b.rubble)) continue;
    b.rubble -= dt;
    if (b.rubble > 0) continue;
    b.rubble = 0;
    for (const c of b.cells) {
      if (gBlock[c] !== CELL.rubble || gBld[c] !== b.id) continue;
      gBlock[c] = CELL.free;
      gBld[c] = -1;
    }
    LAYOUT.ver++;
    FLOW.dirty = true;
  }
}
