// Seeded landmarks go down last, without cutting trees, changing the spawn choice or advancing sim RNG.
import { rng } from '@wc3dev/core';
import { BLD } from '../buildings/buildings.ts';
import { type MapLayer, RIM as R } from '../data/map-layer.ts';
import { findMapPreset } from '../data/map-presets.ts';
import { G } from '../sim/game-state.ts';
import { SOL } from '../units/units.ts';
import { groundRegion } from '../world/flow.ts';
import { CAMP, CELL, cellIdx, cellX, cellZ, gBlock, gLevel, HALF, LAYOUT, MAP, N, NN } from '../world/grid.ts';
import { gSite, LAYER, reserveSite } from './layer-gen.ts';

/** A cached map can get another spawn point on restart. Clear its old mask before founding. */
export function restoreRim(): void {
  if (findMapPreset(MAP)) return;
  gSite.fill(0);
  LAYER.sites = [];
  const sites: MapLayer['sites'][number][] = [];
  for (const { cell, kind } of G.scn.rim) {
    const p = { x: cellX(cell), z: cellZ(cell) };
    reserveSite(p, sites.length);
    LAYER.sites.push(p);
    sites.push({ id: `rim${sites.length}`, kind, at: [p.x / HALF, p.z / HALF], ...(kind === 'cache' ? R.cache : {}) });
  }
  LAYER.doc = sites.length ? { sites, camps: [], zones: [], triggers: [], features: [] } : null;
}

function clear(c: number, pad: number): boolean {
  for (let dz = -pad; dz <= pad; dz++)
    for (let dx = -pad; dx <= pad; dx++) {
      const j = c + dz * N + dx;
      if (gBlock[j] !== CELL.free || gLevel[j] !== gLevel[c]) return false;
    }
  return true;
}

function spaced(x: number, z: number): boolean {
  if ((x - CAMP.x) ** 2 + (z - CAMP.z) ** 2 < R.walk ** 2) return false;
  for (const p of G.camps) if ((x - p.x) ** 2 + (z - p.z) ** 2 < R.campGap ** 2) return false;
  for (const b of BLD) if ((x - b.x) ** 2 + (z - b.z) ** 2 < R.campGap ** 2) return false;
  for (const { cell } of G.scn.rim) if ((x - cellX(cell)) ** 2 + (z - cellZ(cell)) ** 2 < R.apart ** 2) return false;
  return true;
}

/** Reservoir sample. Prefer a full clearing, then a smaller clearing on unusually dense maps. */
function choose(home: number, draw: () => number, pad: number): number {
  let picked = -1;
  let n = 0;
  for (let c = 0; c < NN; c++) {
    if (gBlock[c] !== CELL.free) continue;
    const x = cellX(c);
    const z = cellZ(c);
    const r = Math.max(Math.abs(x), Math.abs(z));
    if (r < HALF * R.outer || r > HALF - R.edge || !clear(c, pad) || groundRegion(c) !== home) continue;
    if (spaced(x, z) && draw() * ++n < 1) picked = c;
  }
  return picked;
}

export function placeRim(): void {
  if (LAYER.doc) return;
  const draw = rng(MAP.seed);
  const home = groundRegion(cellIdx(SOL[0].x, SOL[0].z));
  const kinds = [...R.kinds];
  for (let k = 0; k < R.count[MAP.size]; k++) {
    let cell = -1;
    for (let pad = R.pad; pad >= 0 && cell < 0; pad--) cell = choose(home, draw, pad);
    if (cell < 0) break;
    const kind = kinds.splice(Math.floor(draw() * kinds.length), 1)[0];
    G.scn.rim.push({ cell, kind });
    G.scn.own.push(0);
    G.scn.prog.push(0);
    G.scn.cd.push(0);
  }
  restoreRim();
  LAYOUT.ver++;
}
