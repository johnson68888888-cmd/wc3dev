// Wave spawn side cells: edge bands on small/medium centred maps, and flow-distance staging rings on large /
// off-centre maps so waves arrive inside the night instead of marching across 300 m of fog.
import { hypot } from '@wc3dev/core';
import { DIRS4 } from '@wc3dev/rts/sim';
import { battleFront, FRONT_RULE, frontPoint } from '../data/fronts.ts';
import { WAVE_DEF as W } from '../data/game.ts';
import { BASE_SIZE } from '../data/map.ts';
import { FLOW_DEF } from '../data/zombies.ts';
import { G } from '../sim/game-state.ts';
import { gDomain } from '../world/domain-ground.ts';
import { fDist, fNext } from '../world/flow.ts';
import { CAMP, CELL, cellIdx, cellX, cellZ, gBlock, gWide, HALF, MAP, NN } from '../world/grid.ts';
import { inSideBand } from '../world/wide-paths.ts';

/**
 * A zombie may appear on cell c: free, on a wide passage to the camp, reached by the flow field, in nobody's domain.
 */
export const spawnable = (c: number): boolean =>
  gBlock[c] === CELL.free && gWide[c] === 1 && !gDomain[c] && fDist[c] < Number.POSITIVE_INFINITY;

/** Cell offset (dx, dz) from CAMP lies in compass quadrant k (DIRS4: east, west, south, north). */
function inCampSide(k: number, dx: number, dz: number): boolean {
  const [sx, sz] = DIRS4[k];
  const along = dx * sx + dz * sz;
  return along > 0 && Math.abs(dx * sz - dz * sx) <= along * 1.15;
}

/** Collects a single cell into its matching edge band, far fallback, and (on large / off-centre maps) staging ring. */
function collectCell(
  c: number,
  stage: boolean,
  edge: number[][],
  staged: number[][],
  far: number[],
  stagedAny: number[],
): void {
  const cx = cellX(c);
  const cz = cellZ(c);
  const dx = cx - CAMP.x;
  const dz = cz - CAMP.z;
  const d = hypot(dx, dz);
  if (d < 26) return;
  for (let k = 0; k < 4; k++) if (inSideBand(k, c)) edge[k].push(c);
  if (Math.max(Math.abs(cx), Math.abs(cz)) > HALF - W.edge.far) far.push(c);
  if (!stage || d < W.stage.minDist) return;
  const fd = fDist[c];
  if (fd < W.stage.min || fd > W.stage.max) return;
  stagedAny.push(c);
  for (let k = 0; k < 4; k++) if (inCampSide(k, dx, dz)) staged[k].push(c);
}

function fixedEntries(): boolean {
  const f = battleFront(MAP);
  if (f) {
    G.sideCells = DIRS4.map(() => []);
    const r = FRONT_RULE.spawn;
    for (const lane of f.lanes) {
      const [x, z] = frontPoint(MAP, lane.via[0]);
      for (let a = -r; a <= r; a++)
        for (let b = -r; b <= r; b++) {
          const c = cellIdx(x + a, z + b);
          if (spawnable(c)) G.sideCells[lane.side].push(c);
        }
    }
    return true;
  }
  return false;
}
// Nests and outer objectives can close a passage after gWide is built. On an unstaged
// side prefer cells with an intact route. Only a route costing at least one narrow
// step needs inspection, and adjacent starts share most of their path.
function wideStarts(edge: number[]): number[] {
  if (!edge.some((c) => fDist[c] >= FLOW_DEF.narrow)) return edge;
  const seen = new Uint8Array(NN);
  return edge.filter((c) => {
    let i = c;
    while (i >= 0 && fDist[i] > 0 && !seen[i] && (gWide[i] || gBlock[i] === CELL.building)) {
      seen[i] = 1;
      i = fNext[i];
    }
    const ok = i >= 0 && (fDist[i] === 0 || seen[i] === 2);
    for (let j = c; seen[j] === 1; j = fNext[j]) seen[j] = ok ? 2 : 3;
    return ok;
  });
}
/** Fixes G.sideCells when a wave starts: staged per-side ring on large/off-centre maps, else classic edge band. */
export function computeSideCells(): void {
  if (fixedEntries()) return;
  const stage = HALF > BASE_SIZE / 2 || CAMP.x !== 0 || CAMP.z !== 0;
  const edge: number[][] = DIRS4.map(() => []);
  const staged: number[][] = DIRS4.map(() => []);
  const far: number[] = [];
  const stagedAny: number[] = [];
  for (let c = 0; c < NN; c++) if (spawnable(c)) collectCell(c, stage, edge, staged, far, stagedAny);
  const fallback = stagedAny.length ? stagedAny : far;
  G.sideCells = DIRS4.map((_, k) => {
    if (staged[k].length) return staged[k];
    const wide = wideStarts(edge[k]);
    if (wide.length) return wide;
    if (stagedAny.length) return [...stagedAny];
    const open = wideStarts(fallback);
    return open.length ? open : edge[k].length ? edge[k] : [...fallback];
  });
}
