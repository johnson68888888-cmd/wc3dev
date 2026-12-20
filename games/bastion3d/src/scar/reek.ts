// The Plague King's foul breath: puffs leave his mouth and then belong to the air. king-scars.ts draws them.
// Needs no model, so boss-view.ts can use it while its shaders compile early.
import { REEK } from '../data/scars.ts';

/** Where each puff left the mouth, the way it faced and its age. */
export const reek = Array.from({ length: REEK.max }, () => ({
  x: 0,
  y: 0,
  z: 0,
  dx: 0,
  dz: 0,
  age: REEK.life as number,
}));
let puffs = 0;

/** The roaring king's mouth is at (x, y, z) facing (dx, dz); call every frame, the puffs keep their own gap. */
export function kingReek(x: number, y: number, z: number, dx: number, dz: number): void {
  if (reek[(puffs + REEK.max - 1) % REEK.max].age < REEK.gap) return;
  const p = reek[puffs++ % REEK.max];
  p.x = x;
  p.y = y;
  p.z = z;
  p.dx = dx;
  p.dz = dz;
  p.age = 0;
}
