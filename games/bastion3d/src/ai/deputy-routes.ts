// Local connectivity proof for deputy construction. A path entering the removed rectangle can be rerouted
// if every surviving entrance still joins every other one, including on the grid of 2×2 marching positions.
import { BLD, type Footprint } from '../buildings/buildings.ts';
import { CITY } from '../data/ai.ts';
import { BLD_RULES } from '../data/building-rules.ts';
import { BDEF, type BuildingDef } from '../data/buildings.ts';
import { HUMAN } from '../sim/faction.ts';
import { SOL } from '../units/units.ts';
import { CELL, gBlock, gGate, HALF, inMap, N } from '../world/grid.ts';
import { explored } from '../world/vision.ts';
import { homePoint } from './own-view.ts';

const SIDE = Math.max(BDEF.cc.w, BDEF.lordAltar.w) + 1 + 2 * CITY.routeRadius;
const open = new Uint8Array(SIDE * SIDE);
const queue = new Int32Array(SIDE * SIDE);
const mouth = new Int32Array(4 * SIDE);
let tail = 0;

function visit(i: number): void {
  if (open[i] !== 1) return;
  open[i] = 2;
  queue[tail++] = i;
}

function free(x: number, z: number): boolean {
  return (
    inMap(x, z) &&
    // Vision cells are whole metres aligned to the grid. The low corner is in the same cell as its centre.
    explored(x - HALF, z - HALF) &&
    (gBlock[z * N + x] === CELL.free || gGate[z * N + x] === 1)
  );
}

function fits(x: number, z: number, wide: boolean): boolean {
  return free(x, z) && (!wide || (free(x + 1, z) && free(x, z + 1) && free(x + 1, z + 1)));
}

function inside(i: number, end: number, pad: number): boolean {
  return i >= pad && i < end;
}

function opening(j: number, end: number, pad: number): boolean {
  return j === pad - 1 || j === end;
}

function entrance(i: number, j: number, end: number, endZ: number, pad: number) {
  return (inside(i, end, pad) && opening(j, endZ, pad)) || (inside(j, endZ, pad) && opening(i, end, pad));
}
function entrances(fp: Footprint, w: number, wide: boolean, pad: number): number {
  const extra = +wide;
  const end = pad + w + extra;
  const endZ = pad + fp.cells.length / w + extra;
  open.fill(0);
  let n = 0;
  for (let j = 0; j < endZ + pad; j++) {
    const z = fp.iz0 + j - pad - extra;
    for (let i = 0; i < end + pad; i++) {
      const x = fp.ix0 + i - pad - extra;
      const across = inside(i, end, pad);
      const along = inside(j, endZ, pad);
      if (across && along) continue;
      if (!fits(x, z, wide)) continue;
      const c = j * SIDE + i;
      open[c] = 1;
      if (entrance(i, j, end, endZ, pad)) mouth[n++] = c;
    }
  }

  return n;
}

function joined(fp: Footprint, w: number, wide: boolean, pad: number = CITY.detour): boolean {
  const n = entrances(fp, w, wide, pad);
  if (n < 2) return true;
  tail = 0;
  visit(mouth[0]);
  for (let h = 0; h < tail; h++) {
    const c = queue[h];
    if (c % SIDE) visit(c - 1);
    if (c % SIDE !== SIDE - 1) visit(c + 1);
    visit(c + SIDE);
    visit(c - SIDE);
  }
  for (let k = 1; k < n; k++) if (open[mouth[k]] !== 2) return false;
  return true;
}

function near(fp: Footprint, x: number, z: number, r: number): boolean {
  return Math.abs(fp.cx - x) < r && Math.abs(fp.cz - z) < r;
}

export function sallyLane(def: BuildingDef, fp: Footprint, x: number, z: number): boolean {
  const wing = def.wall && def.w === 1;
  const dx = Math.abs(fp.cx - (wing ? Math.floor(x) + 0.5 : x));
  const dz = Math.abs(fp.cz - (wing ? Math.floor(z) + 0.5 : z));
  return Math.min(dx, dz) < (def.w + CITY.gap) / 2 && Math.max(dx, dz) < BDEF.cc.terr + def.w / 2;
}

function doorFree(fp: Footprint, depth: number): boolean {
  const x = Math.floor(fp.cx + HALF);
  const z = fp.iz0 + depth;
  return free(x, z) && free(x - 1, z) && free(x, z + 1) && free(x - 1, z + 1);
}

/** Leave the four central sally lanes, the training doors and the squares occupied by friendly units free. */
export function keepsRoutes(def: BuildingDef, fp: Footprint): boolean {
  const r = def.w / 2;
  const cc = homePoint();
  if (sallyLane(def, fp, cc.x, cc.z)) return false;
  for (let i = 0; i < SOL.length; i++) {
    const s = SOL[i];
    if (s.alive && s.f === HUMAN && near(fp, s.x, s.z, r + 0.5)) return false;
  }
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    if (!b.alive || b.f !== HUMAN || !b.def.trains) continue;
    if (near(fp, b.x, b.z + (b.def.depth ?? b.def.w) / 2 + BLD_RULES.doorOut, r + 1)) return false;
  }
  if (def.trains && !doorFree(fp, def.depth ?? def.w)) return false;
  return routesAt(def, fp);
}
function routesAt(def: BuildingDef, fp: Footprint) {
  if (joined(fp, def.w, false) && joined(fp, def.w, true)) return true;
  if (!def.wall && !def.range && def.key !== 'house' && def.key !== 'mercenaryCamp' && def.key !== 'lordAltar')
    return false;
  // A completed corner may have its nearest friendly gate more than a local detour away.
  return joined(fp, def.w, false, CITY.routeRadius) && joined(fp, def.w, true, CITY.routeRadius);
}
