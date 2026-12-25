// Wide passages of a new map: cells a fat zombie or the boss walks through, joined to the camp; trees are felled so
// every spawn side and every larger clearing has one. Zombies spawn and the flow field steers on them. The search
// runs in Rust (@wc3dev/kernels, rust/src/wide.rs). No three / DOM.
import { widePaths } from '@wc3dev/kernels';
import { DIRS4 } from '@wc3dev/rts/sim';
import { WAVE_DEF } from '../data/game.ts';
import { FOREST, WIDE } from '../data/map.ts';
import { DRESSED } from '../scenario/domain-dress.ts';
import { LAYER, siteBody } from '../scenario/layer-gen.ts';
import { CAMP, CELL, cellIdx, cellX, cellZ, dropTrees, gBlock, gWide, HALF, N } from './grid.ts';

/** Map side k's wave spawn band (waves.ts) holds cell c. */
export function inSideBand(k: number, c: number): boolean {
  const [sx, sz] = DIRS4[k];
  const x = cellX(c);
  const z = cellZ(c);
  const along = x * sx + z * sz;
  const e = WAVE_DEF.edge;
  return along > HALF - e.inner && along < HALF - e.outer && Math.abs(x * sz - z * sx) < HALF - e.side;
}

/** Marks gWide (roomy cells joined to the camp's roomy ground) after felling the fewest-tree trail from each spawn
 *  side without one and each roomy clearing over FOREST.pocket cells (a step costs 1 + WIDE.treeCost per tree in its
 *  3 × 3 block) back to the wide ground. */
export function openWidePaths(): void {
  const e = WAVE_DEF.edge;
  // The path kernel treats cliffs and water as permanent blockers. Give it the actual
  // footprint before joining clearings, without baking owners or opened caches into terrain.
  const terrain = LAYER.fixed || DRESSED.length ? gBlock.slice() : gBlock;
  if (terrain !== gBlock) {
    for (let k = 0; k < LAYER.fixed; k++) siteBody(k, true, terrain);
    for (let c = 0; c < terrain.length; c++) if (terrain[c] === CELL.site) terrain[c] = CELL.cliff;
  }
  const felled = widePaths(N, terrain, gWide, {
    camp: cellIdx(CAMP.x, CAMP.z),
    half: HALF,
    band: [e.inner, e.outer, e.side],
    treeCost: WIDE.treeCost,
    pocket: FOREST.pocket,
  });
  for (const c of felled) gBlock[c] = CELL.free; // the kernel may have worked on the copy
  if (felled.length) dropTrees(new Set(felled));
}
