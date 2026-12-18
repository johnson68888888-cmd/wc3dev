// Targets that are not zombies: enemy buildings (a short list per faction, rebuilt once per step) and enemy soldiers.
// Range to a building is to its footprint's edge. Sim only.
import { hypot } from '@wc3dev/core';
import { BLD, type Building } from '../buildings/buildings.ts';
import { FACTIONS } from '../data/factions.ts';
import { canHit, HUMAN, isAlly } from '../sim/faction.ts';
import { SOL } from './units.ts';

/** Living building ids of each faction (index = faction id). */
const OF: number[][] = FACTIONS.map(() => []);

/** Rebuilds the per-faction lists; once per step before buildings and soldiers act. */
export function foeIndex(): void {
  for (const l of OF) l.length = 0;
  for (const b of BLD) if (b.alive) OF[b.f]?.push(b.id);
}

/** Distance from (x, z) to building b's footprint edge (0 inside it). */
export function edgeDist(b: Building, x: number, z: number): number {
  const h = b.def.w / 2;
  return hypot(Math.max(0, Math.abs(x - b.x) - h), Math.max(0, Math.abs(z - b.z) - (b.def.depth ?? b.def.w) / 2));
}

/** The player's side only knows the enemy buildings it has scouted (b.seen); other factions know them all. */
const known = (f: number, b: Building): boolean => b.seen || !isAlly(HUMAN, f);

/** Id of the nearest building faction f may attack within r of (x, z) (to its edge), or -1. */
export function foeBld(x: number, z: number, r: number, f: number): number {
  let best = -1;
  let bd = r;
  for (let g = 0; g < OF.length; g++) {
    if (!canHit(f, g)) continue;
    for (const id of OF[g] as number[]) {
      const b = BLD[id] as Building;
      const d = edgeDist(b, x, z);
      if (d <= bd && known(f, b)) {
        bd = d;
        best = id;
      }
    }
  }
  return best;
}

/** Slot of the nearest living soldier faction f may attack within r of (x, z), or -1. */
export function foeSol(x: number, z: number, r: number, f: number): number {
  let best = -1;
  let bd = r * r;
  for (let k = 0; k < SOL.length; k++) {
    const s = SOL[k];
    if (!s?.alive || !canHit(f, s.f)) continue;
    const d = (s.x - x) ** 2 + (s.z - z) ** 2;
    if (d <= bd) {
      bd = d;
      best = k;
    }
  }
  return best;
}
