// Oil barrels: a finished barrel that catches fire (building-fire.ts) explodes OIL.fuse s later, hurting and burning
// the zombies in OIL.r, hurting the soldiers there and setting the ground and flammable buildings around it alight,
// so barrels and trees nearby chain. The fuse runs in Building.cd (0 = unlit; barrels have no weapon).
import { bBurning, igniteBuilding } from './building-fire.ts';
import { BLD, type Building, bDestroy } from './buildings.ts';
import { OIL } from './data/oil.ts';
import { BURN } from './data/status.ts';
import { ZT } from './data/zombies.ts';
import { E, EV } from './events.ts';
import { lightGround } from './fire-spread.ts';
import { soldierArea } from './friendly-splash.ts';
import { zStatusAdd } from './status.ts';
import { zDamageArea } from './zombie-damage.ts';
import { MAX_RAD, Z, ZSTATE, zEach } from './zombies.ts';

const RR = OIL.r * OIL.r;

/** Sets every finished, flammable, not yet burning building whose centre is within OIL.r of (x, z) alight. */
function igniteAround(x: number, z: number): void {
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    if (!b.alive || !b.done || (b.def.flammable ?? 0) <= 0 || bBurning(b)) continue;
    const dx = b.x - x;
    const dz = b.z - z;
    if (dx * dx + dz * dz <= RR) igniteBuilding(b);
  }
}

/** Sets a living zombie whose body is within OIL.r of the blast alight (zEach's visitor, no closure per blast). */
function burnVisit(i: number, d2: number): void {
  if (Z.state[i] === ZSTATE.dying || Math.sqrt(d2) - ZT[Z.type[i]].rad > OIL.r) return;
  zStatusAdd(i, 'burn', BURN.dur);
}

function explode(b: Building): void {
  const x = b.x;
  const z = b.z;
  bDestroy(b);
  zEach(x, z, OIL.r + MAX_RAD, burnVisit);
  zDamageArea(x, z, OIL.r, OIL.dmg, OIL.atk);
  soldierArea(x, z, OIL.r, OIL.dmg, OIL.atk);
  lightGround(x, z, OIL.r);
  igniteAround(x, z);
  EV.emit(E.splash, x, 0, z, OIL.r);
}

/** Per step: a burning barrel lights its fuse; a fuse that runs out blows the barrel up. */
export function oilStep(dt: number): void {
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    if (!b.alive || !b.done || b.def.key !== 'oil') continue;
    if (b.cd > 0) {
      if (!bBurning(b)) {
        b.cd = 0;
        continue;
      }
      b.cd -= dt;
      if (b.cd <= 0) explode(b);
    } else if (bBurning(b)) b.cd = OIL.fuse;
  }
}
