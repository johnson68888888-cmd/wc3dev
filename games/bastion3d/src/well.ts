// Wells: on each fire tick a finished well cuts the fire of every burning tree / ground cell within WELL.r m (a tree
// put out stays standing, like firefighting) and cools the flammable buildings in range so they don't catch fire and
// puts out the ones already burning.
import { bBurning } from './building-fire.ts';
import { BLD, type Building } from './buildings.ts';
import { FIRE } from './data/fire.ts';
import { WELL } from './data/well.ts';
import { douseCell } from './fire-fight.ts';
import { crossesFireTick } from './fire-spread.ts';
import { cellIdx, gFire, N } from './grid.ts';

const RR = WELL.r * WELL.r;

function douseAround(w: Building): void {
  const c = cellIdx(w.x, w.z);
  if (c < 0) return;
  const cx = c % N;
  const cz = (c - cx) / N;
  const r = Math.ceil(WELL.r);
  const z0 = Math.max(0, cz - r);
  const z1 = Math.min(N - 1, cz + r);
  const x0 = Math.max(0, cx - r);
  const x1 = Math.min(N - 1, cx + r);
  for (let z = z0; z <= z1; z++) {
    for (let x = x0; x <= x1; x++) {
      if ((x - cx) * (x - cx) + (z - cz) * (z - cz) <= RR) douseCell(z * N + x, WELL.cut);
    }
  }
}

function coolAround(w: Building, dHeat: number): void {
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    if (!b.alive || b.heat <= 0) continue;
    const dx = b.x - w.x;
    const dz = b.z - w.z;
    if (dx * dx + dz * dz <= RR) b.heat = Math.max(0, b.heat - dHeat);
  }
}

/** Cuts the fire on the footprint of every burning building in range (douseCell leaves building cells to soldiers);
 *  once all its cells are out it can't re-ignite from its own heat. */
function quenchAround(w: Building): void {
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    if (!b.alive || !b.done || (b.def.flammable ?? 0) <= 0 || !bBurning(b)) continue;
    const dx = b.x - w.x;
    const dz = b.z - w.z;
    if (dx * dx + dz * dz > RR) continue;
    let lit = false;
    for (let k = 0; k < b.cells.length; k++) {
      const c = b.cells[k];
      gFire[c] = Math.max(0, gFire[c] - WELL.cut);
      lit ||= gFire[c] > 0;
    }
    if (!lit) b.heat = 0;
  }
}

/** Per step: on a fire tick, every finished well douses the fire around it. Runs before the building fire tick, so
 *  the cells it puts out don't heat the buildings beside them. */
export function wellStep(dt: number): void {
  if (!crossesFireTick(dt)) return;
  const dHeat = WELL.cool * FIRE.tick;
  for (let i = 0; i < BLD.length; i++) {
    const w = BLD[i];
    if (w.alive && w.done && w.def.key === 'well') {
      douseAround(w);
      quenchAround(w);
      coolAround(w, dHeat);
    }
  }
}
