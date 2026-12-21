// Camp healing: wounded soldiers get the best nearby shelter's rate when the area is calm.
import { BLD, type Building } from '../buildings/buildings.ts';
import { bLit } from '../buildings/detect.ts';
import { HEAL } from '../data/camp-heal.ts';
import { isAlly } from '../sim/faction.ts';
import { gBld, HALF, N } from '../world/grid.ts';
import { mend } from './ailments.ts';
import { SOL, type Soldier } from './units.ts';
import { zNearest } from './z-nearest.ts';

const R2 = HEAL.r * HEAL.r;

/** Hp per second while hurt. A completed well or command centre overrides ordinary firelight. */
export function campHps(s: Soldier): number {
  if (s.def.hero) return 0;
  const share = shelter(s);
  return share && zNearest(s.x, s.z, HEAL.calm, s.f) < 0 ? s.def.hp * share : 0;
}

function shelterShare(s: Soldier, b: Building): number {
  if (!b.alive || !b.done || !isAlly(s.f, b.f)) return 0;
  if ((b.x - s.x) ** 2 + (b.z - s.z) ** 2 > R2) return 0;
  if (b.def.key === 'cc' || b.def.key === 'well') return HEAL.core;
  return bLit(b) ? HEAL.share : 0;
}

// Only inspect nearby occupancy cells. Multi-cell footprints still use centre distance and cannot stack.
function shelter(s: Soldier): number {
  const x = s.x + HALF;
  const z = s.z + HALF;
  const x0 = Math.max(0, Math.floor(x - HEAL.r));
  const x1 = Math.min(N - 1, Math.floor(x + HEAL.r));
  const z1 = Math.min(N - 1, Math.floor(z + HEAL.r));
  let share = 0;
  for (let iz = Math.max(0, Math.floor(z - HEAL.r)); iz <= z1; iz++) {
    for (let i = iz * N + x0; i <= iz * N + x1; i++) {
      const id = gBld[i];
      if (id < 0) continue;
      share = Math.max(share, shelterShare(s, BLD[id]));
      if (share === HEAL.core) return share;
    }
  }
  return share;
}

export function campHealStep(dt: number): void {
  for (let k = 0; k < SOL.length; k++) {
    const s = SOL[k] as Soldier;
    if (!s.alive || s.dying || s.def.hero || s.hp >= s.def.hp) continue;
    const hps = campHps(s);
    if (hps) mend(s, hps * dt);
  }
}
