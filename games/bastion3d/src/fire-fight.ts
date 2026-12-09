// Firefighting: on each fire tick every living idle non-hero soldier beats out burning tree / ground cells within
// FIGHT.reach cells (gFire -= FIGHT.cut; a tree stays standing when it reaches 0). Stateless; buildings keep burning.
import { ANIM } from './anim-mode.ts';
import { FIGHT } from './data/fire-fight.ts';
import { E, EV } from './events.ts';
import { crossesFireTick } from './fire-spread.ts';
import { CELL, cellIdx, cellX, cellZ, gBlock, gFire, N } from './grid.ts';
import { SOL, type Soldier } from './units.ts';

const { tree: TREE, free: FREE } = CELL;

/** Cuts `cut` fire ticks off burning tree / ground cell c; true when it was burning. A tree put out tells the view
 *  (treeDoused). Shared with wells (well.ts). */
export function douseCell(c: number, cut: number): boolean {
  if (gFire[c] === 0) return false;
  const b = gBlock[c];
  if (b !== TREE && b !== FREE) return false;
  gFire[c] = Math.max(0, gFire[c] - cut);
  if (gFire[c] === 0 && b === TREE) EV.emit(E.treeDoused, cellX(c), 0, cellZ(c), 0, c);
  return true;
}

function fight(s: Soldier): void {
  const c = cellIdx(s.x, s.z);
  if (c < 0) return;
  const cx = c % N;
  const cz = (c - cx) / N;
  let left: number = FIGHT.perSoldier;
  for (let dz = -FIGHT.reach; dz <= FIGHT.reach && left > 0; dz++) {
    for (let dx = -FIGHT.reach; dx <= FIGHT.reach && left > 0; dx++) {
      const nx = cx + dx;
      const nz = cz + dz;
      if (nx >= 0 && nz >= 0 && nx < N && nz < N && douseCell(nz * N + nx, FIGHT.cut)) left--;
    }
  }
}

/** Per step: on a fire tick, every idle soldier fights the fire beside it. */
export function fireFightStep(dt: number): void {
  if (!crossesFireTick(dt)) return;
  for (let k = 0; k < SOL.length; k++) {
    const s = SOL[k];
    if (s.alive && !s.dying && !s.def.hero && s.mode === ANIM.idle) fight(s);
  }
}
