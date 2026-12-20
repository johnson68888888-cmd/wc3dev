// Stable lateral preferences across each approach. Only take steps descending the current siege field.
import { hypot } from '@wc3dev/core';
import { MARCH } from '../data/zombies.ts';
import { fDist, fNext } from '../world/flow.ts';
import { laneOffset, OFF_LANE } from '../world/front-grid.ts';
import { CELL, cellX, cellZ, gBlock, gWide, MAP, N } from '../world/grid.ts';

export function marchFactor(cost: number, speed: number): number {
  if (cost <= MARCH.normal || !Number.isFinite(cost)) return 1;
  const gain = MAP.size === 'epic' ? MARCH.epic : MAP.size === 'vast' ? MARCH.vast : 1;
  const fraction = Math.min(1, (cost - MARCH.normal) / (MARCH.full - MARCH.normal));
  return 1 + fraction * Math.max(0, Math.min(gain, MARCH.cap / speed) - 1);
}

function betterStep(k: number, best: number, target: number, error: number): boolean {
  const e = Math.abs(laneOffset[k] - target);
  return e < error || (e === error && fDist[k] < fDist[best]);
}
export function marchHop(c: number, nx: number, id: number): number {
  if (
    !laneOffset.length ||
    laneOffset[c] === OFF_LANE ||
    fDist[c] <= MARCH.release ||
    !gWide[c] ||
    gBlock[nx] !== CELL.free
  )
    return nx;
  const target = ((Math.imul(id, 0x9e3779b1) >>> 24) / 127.5 - 1) * MARCH.spread;
  let best = nx;
  let error = Math.abs(laneOffset[nx] - target);
  for (let dz = -1; dz <= 1; dz++) {
    if (gBlock[c + dz * N] !== CELL.free) continue;
    for (let dx = -1; dx <= 1; dx++) {
      const k = c + dz * N + dx;
      if (
        fDist[k] >= fDist[c] ||
        !gWide[k] ||
        laneOffset[k] === OFF_LANE ||
        gBlock[k] !== CELL.free ||
        gBlock[c + dx] !== CELL.free
      )
        continue;
      if (betterStep(k, best, target, error)) {
        best = k;
        error = Math.abs(laneOffset[k] - target);
      }
    }
  }
  return best;
}
/** Unit steer direction from (x, z) to flow cell nx, or halfway to the cell after it across open ground. */
export function aimAt(ST: Float64Array, x: number, z: number, nx: number, lookAhead: boolean): void {
  let tx = cellX(nx);
  let tz = cellZ(nx);
  const n2 = fNext[nx];
  if (lookAhead && gBlock[nx] !== CELL.building && n2 >= 0 && gBlock[n2] === CELL.free) {
    // look one more step ahead to cut zig-zags in open ground
    tx = (tx + cellX(n2)) * 0.5;
    tz = (tz + cellZ(n2)) * 0.5;
  }
  const dx = tx - x;
  const dz = tz - z;
  const d = hypot(dx, dz);
  ST[0] = d > 1e-6 ? dx / d : dx;
  ST[1] = d > 1e-6 ? dz / d : dz;
}
