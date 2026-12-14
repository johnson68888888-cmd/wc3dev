// Firebearer pot burst (projectiles.ts calls it where a firebearer's pot lands): sets the zombies in FIRE_POT.r
// burning and lights the free ground under it. The pot's splash damage itself is the normal projectile splash.
import { FIRE_POT } from '../data/firebearer.ts';
import { BURN } from '../data/status.ts';
import { ZT } from '../data/zombies.ts';
import { lightGround } from '../fire/fire-spread.ts';
import { zStatusAdd } from '../zombies/status.ts';
import { MAX_RAD, Z, ZSTATE, zEach } from '../zombies/zombies.ts';

const { dying: DYING } = ZSTATE;

// burns only: heroArea would add a 0-damage hit credited to hero skills
function burnVisit(i: number, d2: number): void {
  if (Z.state[i] !== DYING && Math.sqrt(d2) - ZT[Z.type[i]].rad <= FIRE_POT.r) zStatusAdd(i, 'burn', BURN.dur);
}

/** A firebearer's pot bursts at (x, z). */
export function firePotBurst(x: number, z: number): void {
  zEach(x, z, FIRE_POT.r + MAX_RAD, burnVisit);
  lightGround(x, z, FIRE_POT.r);
}
