// The map as it was generated, kept beside the one played on: a new game on the same map gets its forest back at once.
// No three / DOM.
import {
  CAMP,
  gBld,
  gBlock,
  gClaim,
  gCut,
  gFire,
  gGate,
  gHeight,
  gLevel,
  gRotBlock,
  gWide,
  LAYOUT,
  replant,
  type Tree,
  terrData,
  trees,
} from './grid.ts';
import { gCorner, RELIEF_SPAN } from './heights.ts';

const kept = {
  block: new Uint8Array(0),
  level: new Uint8Array(0),
  wide: new Uint8Array(0),
  height: new Float32Array(0),
  corner: new Float32Array(0),
  span: { ...RELIEF_SPAN },
  camp: { ...CAMP },
  trees: [] as Tree[],
};

/** Keeps a copy of the map just generated (genMap). */
export function keepMap(): void {
  kept.block = gBlock.slice();
  kept.level = gLevel.slice();
  kept.wide = gWide.slice();
  kept.height = gHeight.slice();
  kept.corner = gCorner.slice();
  kept.span = { ...RELIEF_SPAN };
  kept.camp = { ...CAMP };
  kept.trees = trees.slice();
}

/** Puts that map back, as if it had been generated once more. */
export function restoreMap(): void {
  gBlock.set(kept.block);
  gLevel.set(kept.level);
  gWide.set(kept.wide);
  gHeight.set(kept.height);
  gCorner.set(kept.corner);
  Object.assign(RELIEF_SPAN, kept.span);
  Object.assign(CAMP, kept.camp);
  for (const a of [gGate, gCut, gFire, gRotBlock, terrData]) a.fill(0);
  gBld.fill(-1);
  gClaim.fill(-1);
  replant(kept.trees);
  LAYOUT.reused = -1;
  LAYOUT.mapVer++;
}
