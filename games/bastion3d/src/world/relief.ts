// Highland relief of a new map (numbers: data/map.ts RELIEF): structured RTS mesas with gentle low-frequency warp,
// morphological opening/closing (no skinny ridges or jagged slits), safe Lv2 inset, cliffs and stranded lowering.
// No three / DOM.
import { hypot, rng } from '@wc3dev/core';
import { fbmGrid, terraces } from '@wc3dev/kernels';
import { labelPatches, someAround } from '@wc3dev/rts/sim';
import { RELIEF as R } from '../data/map.ts';
import { domainFloor } from './domain-ground.ts';
import { CAMP, CELL, cellIdx, cellX, cellZ, gBlock, gHeight, gLevel, HALF, MAP, N, NN } from './grid.ts';
import { type Mesa, mesaDist, planMesas, reliefEdgePad, reliefSeaPad } from './relief-shapes.ts';
import { inlandCell } from './waters.ts';

const nearSea = (c: number, pad: number): boolean => MAP.water === 'sea' && inlandCell(c) < pad;

/** Cells that must remain low ground (map border wave corridor, coastal beach, and non-pick lowland camp area). */
function buildForbidMask(): Uint8Array {
  const forbid = new Uint8Array(NN);
  const pad = reliefEdgePad();
  const sPad = reliefSeaPad();
  const citadelOuter = MAP.relief !== 'citadel' || (MAP.spawn !== 'center' && hypot(CAMP.x, CAMP.z) > HALF * 0.25);
  const clearCamp = MAP.spawn !== 'pick' && citadelOuter;
  const campClearR =
    MAP.relief === 'citadel' ? 16 : Math.min(R.campR - R.campFade, Math.max(18, Math.round(HALF * 0.34)));
  for (let iz = 0; iz < N; iz++) {
    for (let ix = 0; ix < N; ix++) {
      const c = iz * N + ix;
      if (ix < pad || iz < pad || ix >= N - pad || iz >= N - pad || nearSea(c, sPad)) {
        forbid[c] = 1;
        continue;
      }
      if (clearCamp && hypot(cellX(c) - CAMP.x, cellZ(c) - CAMP.z) < campClearR) forbid[c] = 1;
    }
  }
  return forbid;
}

/** Rasterises structured mesas with gentle low-frequency contour warp into gLevel. */
function rasterizeMesas(mesas: readonly Mesa[], forbid: Uint8Array): void {
  const r = rng(MAP.seed + 0x9b31);
  const warp = fbmGrid(N, r() * 512, r() * 512, 2, R.warpFreq, 2);
  const warpAmp = N <= 144 ? R.warpAmp * 0.75 : R.warpAmp;
  // A contour can expand by at most the largest negative warp. Visit its enclosing rectangle once
  // instead of evaluating every signed distance at every cell. The maximum level wins in either order.
  let pad = 0;
  for (let c = 0; c < NN; c++) pad = Math.max(pad, -warp[c] * warpAmp);
  gLevel.fill(0);
  for (const m of mesas) paintMesa(m, forbid, warp, warpAmp, pad);
  levelDomains();
}

function paintMesa(m: Mesa, forbid: Uint8Array, warp: Float64Array, warpAmp: number, pad: number): void {
  const x0 = Math.max(0, Math.floor(HALF + m.cx - m.rx - pad));
  const x1 = Math.min(N, Math.ceil(HALF + m.cx + m.rx + pad));
  const z0 = Math.max(0, Math.floor(HALF + m.cz - m.rz - pad));
  const z1 = Math.min(N, Math.ceil(HALF + m.cz + m.rz + pad));
  for (let z = z0; z < z1; z++)
    for (let x = x0; x < x1; x++) {
      const c = z * N + x;
      if (gLevel[c] >= m.lv || forbid[c]) continue;
      if (mesaDist(m, x - HALF + 0.5, z - HALF + 0.5) + warp[c] * warpAmp <= 0) gLevel[c] = m.lv;
    }
}

/** Lays out structured cliff levels (all 0 on a flat map); sea shores and outer wave highways stay low. */
export function genLevels(): void {
  if (MAP.relief === 'flat') return;
  const forbid = buildForbidMask();
  rasterizeMesas(planMesas(), forbid);
  const small = N <= 144;
  const open = small ? 3 : R.openR;
  terraces(N, gLevel, forbid, {
    close: small ? 2 : R.closeR,
    open,
    // Distance >= inset is equivalent to erosion by (inset - 1).
    inset: (small ? 7 : R.l2Inset) - 1,
    topOpen: Math.max(2, open - 1),
    minArea: small ? 100 : R.minArea,
    passes: 2,
  });
  levelDomains();
}
function levelDomains(): void {
  for (let c = 0; c < NN; c++) {
    const lv = domainFloor(c);
    if (lv >= 0) gLevel[c] = lv;
  }
}

/** Marks cliffs (land above any of its 8 neighbours), the rest of the land free, heights from the levels. */
export function genCliffs(): void {
  for (let c = 0; c < NN; c++) {
    if (gBlock[c] === CELL.water) continue;
    gHeight[c] = gLevel[c] * R.step;
    gBlock[c] = gLevel[c] > 0 && aboveNeighbour(c) ? CELL.cliff : CELL.free;
  }
}

/** Lowers by one level every plateau none of whose ground the camp can walk to; true if any was. */
export function lowerStranded(): boolean {
  const walk = labelPatches(N, (c) => (gBlock[c] === CELL.free ? 0 : -1));
  const home = walk.id[cellIdx(CAMP.x, CAMP.z)];
  const lv = labelPatches(N, (c) => (gBlock[c] === CELL.water ? -1 : gLevel[c]));
  const reached = new Uint8Array(lv.size.length);
  for (let c = 0; c < NN; c++) if (walk.id[c] === home && lv.id[c] >= 0) reached[lv.id[c]] = 1;
  let lowered = false;
  for (let c = 0; c < NN; c++) {
    const p = lv.id[c];
    if (p < 0 || reached[p] || gLevel[c] === 0) continue;
    gLevel[c]--;
    lowered = true;
  }
  return lowered;
}
const aboveNeighbour = (c: number): boolean => someAround(N, c, (o) => gLevel[o] < gLevel[c]);
