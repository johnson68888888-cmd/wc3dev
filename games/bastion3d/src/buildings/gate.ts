// Gate alignment and stone conversion share the same centre cell and four-neighbour wall line.
import { BDEF } from '../data/buildings.ts';
import { GATE_CONVERT } from '../data/upgrades.ts';
import { cellIdx, gBld, HALF } from '../world/grid.ts';
import { BLD, type Building, bDestroy, placeBuilding } from './buildings.ts';

function at(x: number, z: number): Building | undefined {
  return BLD[gBld[cellIdx(x, z)]];
}
function wallEnds(x: number, z: number, dx: number, dz: number): boolean {
  return !!(at(x - dx, z - dz)?.def.wall && at(x + dx, z + dz)?.def.wall);
}
export function gateAxis(x: number, z: number, drag: readonly [number, number] | null): boolean {
  const end = (BDEF.gate.w + 1) / 2;
  const h = wallEnds(x, z, end, 0);
  const v = wallEnds(x, z, 0, end);
  if (h !== v) return v;
  return !!drag && Math.abs(Math.floor(z + HALF) - drag[1]) > Math.abs(Math.floor(x + HALF) - drag[0]);
}
function intact(b: Building | undefined, mid: Building): b is Building {
  return !!b && b.alive && b.f === mid.f && b.done && b.def.key === 'swall' && b.hp === b.mhp;
}
export function gateRun(b: Building): Building[] | null {
  if (!intact(b, b)) return null;
  for (const dx of [1, 0]) {
    const dz = 1 - dx;
    const a = at(b.x - dx, b.z - dz);
    const c = at(b.x + dx, b.z + dz);
    if (intact(a, b) && intact(c, b)) return [a, b, c];
  }
  return null;
}
export function convertGate(run: Building[]): Building {
  const [a, b] = run;
  for (const w of run) bDestroy(w, true);
  const g = placeBuilding('gate', b.x, b.z, false, b.f, a.x === b.x);
  g.buildTime = GATE_CONVERT.bt;
  return g;
}
