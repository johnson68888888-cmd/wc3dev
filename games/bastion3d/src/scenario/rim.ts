// Seeded landmarks go down last, without cutting trees, changing the spawn choice or advancing sim RNG.
import { rng } from '@wc3dev/core';
import { BLD } from '../buildings/buildings.ts';
import { type MapLayer, RIM as R } from '../data/map-layer.ts';
import { findMapPreset } from '../data/map-presets.ts';
import { G } from '../sim/game-state.ts';
import { SOL } from '../units/units.ts';
import { markDiscs } from '../world/disc-mask.ts';
import { gDomain } from '../world/domain-ground.ts';
import { flowGridEdited, groundRegion } from '../world/flow.ts';
import { CAMP, CELL, cellIdx, cellX, cellZ, gBlock, gLevel, HALF, LAYOUT, MAP, N, NN } from '../world/grid.ts';
import { Z } from '../zombies/zombies.ts';
import { gSite, LAYER, reserveSite, siteBody, siteSolid } from './layer-gen.ts';

/** A cached map can get another spawn point on restart. Clear its old mask before founding. */
export function restoreRim(block: Uint8Array = gBlock): void {
  if (!findMapPreset(MAP)) {
    for (let k = 0; k < LAYER.sites.length; k++) siteBody(k, false);
    rebuildRim();
  }
  LAYER.doc?.sites.forEach((_, k) => {
    siteBody(k, siteSolid(k), block);
  });
  LAYOUT.ver++;
  flowGridEdited();
}

function rebuildRim(): void {
  gSite.fill(0);
  const doc = LAYER.doc;
  if (!doc) return;
  LAYER.sites.length = LAYER.fixed;
  const sites: MapLayer['sites'][number][] = doc.sites.slice(0, LAYER.fixed);
  for (const { cell, kind } of G.scn.rim) {
    const p = { x: cellX(cell), z: cellZ(cell) };
    LAYER.sites.push(p);
    sites.push({ id: `rim${sites.length}`, kind, at: [p.x / HALF, p.z / HALF], ...(kind === 'cache' ? R.cache : {}) });
  }
  LAYER.doc = { ...doc, sites };
  LAYER.sites.forEach(reserveSite);
}

/** Cells along the side of the largest open, level square whose last corner (+x, +z) is each cell. */
function openSquares(occupied: Uint8Array): Uint8Array {
  const side = new Uint8Array(NN);
  for (let c = N + 1; c < NN; c++) {
    if (gBlock[c] !== CELL.free || occupied[c]) continue;
    const level = gLevel[c];
    const flat = gLevel[c - 1] === level && gLevel[c - N] === level && gLevel[c - N - 1] === level;
    side[c] = flat ? Math.min(side[c - 1], side[c - N], side[c - N - 1], 254) + 1 : 1;
  }
  return side;
}

/** Every cell a landmark may stand on, in grid order, and the largest clearing around it (R.pad to R.pad + 2). */
function openSpots(home: number, occupied: Uint8Array): { cells: number[]; room: number[] } {
  const side = openSquares(occupied);
  const clear = (c: number, pad: number): boolean => side[c + pad * (N + 1)] > 2 * pad;
  // too near the city, the landmarks, the camps or the buildings
  const taken = new Uint8Array(NN);
  markDiscs(taken, [CAMP], R.walk);
  markDiscs(taken, [...LAYER.sites, ...G.camps, ...BLD], R.campGap);
  const cells: number[] = [];
  const room: number[] = [];
  for (let c = 0; c < NN; c++) {
    if (gBlock[c] !== CELL.free || gDomain[c] || taken[c]) continue;
    const x = cellX(c);
    const z = cellZ(c);
    const r = Math.max(Math.abs(x), Math.abs(z));
    if (r < HALF * R.outer || r > HALF - R.edge) continue;
    if (!clear(c, R.pad) || groundRegion(c) !== home) continue;
    let pad: number = R.pad;
    while (pad < R.pad + 2 && clear(c, pad + 1)) pad++;
    cells.push(c);
    room.push(pad);
  }
  return { cells, room };
}

/** Reservoir sample. Prefer a full clearing, then a smaller clearing on unusually dense maps. */
function choose({ cells, room }: ReturnType<typeof openSpots>, draw: () => number, pad: number): number {
  let picked = -1;
  let n = 0;
  cells.forEach((c, k) => {
    if (room[k] >= pad && apart(c) && draw() * ++n < 1) picked = c;
  });
  return picked;
}
function apart(c: number): boolean {
  const x = cellX(c);
  const z = cellZ(c);
  return G.scn.rim.every(({ cell }) => (x - cellX(cell)) ** 2 + (z - cellZ(cell)) ** 2 >= R.apart ** 2);
}

export function placeRim(): void {
  if (findMapPreset(MAP)) return;
  const draw = rng(MAP.seed);
  const home = groundRegion(cellIdx(SOL[0].x, SOL[0].z));
  const kinds = [...R.kinds];
  const occupied = new Uint8Array(NN);
  for (let i = 0; i < Z.n; i++) occupied[cellIdx(Z.x[i], Z.z[i])] = 1;
  for (const r of G.runes) occupied[cellIdx(r.x, r.z)] = 1;
  const spots = openSpots(home, occupied);
  for (let k = 0; k < R.count[MAP.size]; k++) {
    let cell = -1;
    for (let pad = R.pad + 2; pad >= R.pad && cell < 0; pad--) cell = choose(spots, draw, pad);
    if (cell < 0) break;
    const kind = kinds.splice(Math.floor(draw() * kinds.length), 1)[0];
    G.scn.rim.push({ cell, kind });
    G.scn.own.push(0);
    G.scn.prog.push(0);
    G.scn.cd.push(0);
  }
  restoreRim();
}
