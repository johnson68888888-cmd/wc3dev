// Rubble heaps: a destroyed building (not a wall) leaves its cells blocked for RUBBLE_LIFE s. Sim only; the
// look is rubble-view.ts.
import type { Building } from './buildings.ts';
import { RUBBLE_LIFE } from './data/rubble.ts';
import { CELL, FLOW, gBld, gBlock, LAYOUT } from './grid.ts';

/** Blocks b's (just vacated) cells with its heap. */
export function leaveRubble(b: Building): void {
  if (b.def.wall) return;
  b.rubble = RUBBLE_LIFE;
  for (const c of b.cells) {
    gBlock[c] = CELL.rubble;
    gBld[c] = b.id;
  }
}

/** Ages the heaps; a heap that ran out frees its cells (the flow field re-reads them). */
export function rubbleStep(blds: readonly Building[], dt: number): void {
  for (let i = 0; i < blds.length; i++) {
    const b = blds[i];
    if (b.rubble <= 0) continue;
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
