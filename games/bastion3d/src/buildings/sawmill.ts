// Sawmills: reach and tree caps per level, the trees a spot would claim, claiming them, wood per economy tick.

import { eachDiscCell } from '@wc3dev/rts/sim';
import { BLD_RULES } from '../data/building-rules.ts';
import { G } from '../sim/game-state.ts';
import { CELL, gBlock, gClaim, gCut, HALF, N } from '../world/grid.ts';
import type { Building } from './buildings.ts';

/** Sawmill reach, tree cap, trees per wood and wood/tick cap at `b`'s current upgrade level. */
export function sawStats(b?: Pick<Building, 'st'>): { reach: number; trees: number; perWood: number; maxWood: number } {
  const R = BLD_RULES;
  const s = b?.st;
  return {
    reach: s?.sawReach ?? R.sawReach,
    trees: s?.sawTrees ?? R.sawTrees,
    perWood: s?.treesPerWood ?? R.treesPerWood,
    maxWood: s?.sawWood ?? R.sawWood,
  };
}
function eachSawCell(x: number, z: number, fn: (c: number) => void, reach: number = BLD_RULES.sawReach): void {
  eachDiscCell(N, Math.floor(x + HALF), Math.floor(z + HALF), reach, fn);
}
/** Trees in sawmill range not claimed by another sawmill. */
export function sawPreview(x: number, z: number, ignore = -1, known?: (c: number) => boolean): number {
  previewIgnore = ignore;
  previewKnown = known;
  previewCount = 0;
  eachSawCell(x, z, countTree);
  return previewCount;
}
let previewIgnore = -1;
let previewKnown: ((c: number) => boolean) | undefined;
let previewCount = 0;
function countTree(c: number): void {
  if (gBlock[c] === CELL.tree && (gClaim[c] < 0 || gClaim[c] === previewIgnore) && (!previewKnown || previewKnown(c)))
    previewCount++;
}
/** Wood left in the trees a sawmill at (x, z) would claim (-1 when trees hold infinite wood). */
export function sawPreviewWood(x: number, z: number): number {
  const cap = G.rules.woodPerTree;
  if (cap <= 0) return -1;
  let n = 0;
  let wood = 0;
  eachSawCell(x, z, (c) => {
    if (gBlock[c] !== CELL.tree || gClaim[c] >= 0 || n >= BLD_RULES.sawTrees) return;
    n++;
    wood += cap - gCut[c];
  });
  return wood;
}
/** Adds unclaimed trees in reach to sawmill b, up to its level cap. */
export function sawClaim(b: Building): void {
  const st = sawStats(b);
  eachSawCell(
    b.x,
    b.z,
    (c) => {
      if (gBlock[c] !== CELL.tree || gClaim[c] >= 0 || b.trees.length >= st.trees) return;
      gClaim[c] = b.id;
      b.trees.push(c);
    },
    st.reach,
  );
  b.woodRate = sawWoodRate(b.trees.length, b);
}
/** Wood per economy tick of a sawmill with `trees` trees in reach (respects upgrade level). */
export function sawWoodRate(trees: number, b?: Pick<Building, 'st'>): number {
  const st = sawStats(b);
  return Math.min(st.maxWood, Math.floor(Math.min(st.trees, trees) / st.perWood));
}
