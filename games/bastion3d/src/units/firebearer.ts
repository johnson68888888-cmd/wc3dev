// Firebearer pot burst (projectiles.ts calls it where a firebearer's pot lands): sets the zombies in FIRE_POT.r
// burning and lights the free ground under it. The pot's splash damage itself is the normal projectile splash.

import { BLD } from '../buildings/buildings.ts';
import { FIRE_POT } from '../data/firebearer.ts';
import { MORTAR } from '../data/siege.ts';
import { BURN } from '../data/status.ts';
import { ZT } from '../data/zombies.ts';
import { igniteBuilding } from '../fire/building-fire.ts';
import { lightGround } from '../fire/fire-spread.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { zStatusAdd } from '../zombies/status.ts';
import { MAX_RAD, Z, ZSTATE, zEach } from '../zombies/zombies.ts';
import { edgeDist } from './foe-target.ts';

const { dying: DYING } = ZSTATE;

// burns only: heroArea would add a 0-damage hit credited to hero skills
function burnVisit(i: number, d2: number): void {
  if (Z.state[i] !== DYING && Math.sqrt(d2) - ZT[Z.type[i]].rad <= FIRE_POT.r) zStatusAdd(i, 'burn', BURN.dur);
}

/** Footprint centres are blocked ground. Ignite the structure directly on a hit. */
export function mortarBurst(x: number, z: number, f: number = HUMAN): void {
  const safe = !!G.doctrines.alchemy && f === HUMAN;
  lightGround(x, z, MORTAR.fire, undefined, safe);
  for (const b of BLD)
    if (b.alive && (!safe || b.f !== HUMAN) && b.st.flammable && edgeDist(b, x, z) <= MORTAR.fire) igniteBuilding(b);
  zEach(x, z, MORTAR.fire + MAX_RAD, burnMortar);
}
function burnMortar(i: number, d2: number): void {
  if (Math.sqrt(d2) - ZT[Z.type[i]].rad <= MORTAR.fire) burnVisit(i, d2);
}
/** A firebearer's pot bursts at (x, z). */
export function firePotBurst(x: number, z: number, f: number = HUMAN): void {
  zEach(x, z, FIRE_POT.r + MAX_RAD, burnVisit);
  lightGround(x, z, FIRE_POT.r, undefined, !!G.doctrines.alchemy && f === HUMAN);
}
