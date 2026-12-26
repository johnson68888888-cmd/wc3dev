// The player's own towers of the court in a match: each finished building has its spells, and loses them when it falls.
import { BLD, type Building } from '../buildings/buildings.ts';
import { CAMP } from '../world/grid.ts';
import { WELLS } from './marks.ts';
import { SPIRES, Spire } from './spires.ts';

const stands = (b: Building): boolean => !!b.def.spire && b.alive && b.done;
export const spireOf = (b: Building): Spire | undefined => SPIRES.find((s) => s.own === b.id);
/** A tower's front looks away from the camp, by quarters. */
export const spireFront = (x: number, z: number): number =>
  Math.round(Math.atan2(x - CAMP.x, z - CAMP.z) / (Math.PI / 2)) * (Math.PI / 2);

/** New towers join, the fallen leave with their spring or barrier. */
export function musterSpires(): void {
  let n = 0;
  for (let i = 0; i < BLD.length; i++) if (stands(BLD[i])) n++;
  let standing = 0;
  for (let i = 0; i < SPIRES.length; i++) {
    const s = SPIRES[i];
    if (s.own < 0) continue;
    if (stands(BLD[s.own])) standing++;
    else {
      leave(s);
      i--;
    }
  }
  if (n === standing) return;
  for (const b of BLD) {
    if (!stands(b) || !b.def.spire || spireOf(b)) continue;
    const s = new Spire(b.def.spire.id, b.x, b.z, spireFront(b.x, b.z), b.f);
    s.own = b.id;
    SPIRES.push(s);
  }
}
function leave(s: Spire): void {
  SPIRES.splice(SPIRES.indexOf(s), 1);
  s.lower();
  const k = s.id === 'T01' ? WELLS.findIndex((w) => w.x === s.x && w.z === s.z) : -1;
  if (k >= 0) WELLS.splice(k, 1);
}
