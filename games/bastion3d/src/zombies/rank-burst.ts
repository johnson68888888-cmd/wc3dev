// Stamp the actual victim position before a lethal hit can remove it. The primary blow runs separately.
import type { Building } from '../buildings/buildings.ts';
import { CANTICLE } from '../data/father.ts';
import { siegeRange, ZRANK } from '../data/zombies.ts';
import { E, EV } from '../sim/events.ts';
import type { Soldier } from '../units/units.ts';
import { faceX, faceZ } from './siege-cast.ts';
import { Z } from './zombies.ts';

export function structureContact(i: number, b: Building): void {
  const rank = Z.rank[i];
  if (rank !== ZRANK.ram && !siegeRange(rank)) return;
  const x = faceX(i, b);
  const z = faceZ(i, b);
  if (rank === ZRANK.father)
    EV.emit(
      E.fatherStrike,
      x,
      Math.atan2(x - Z.x[i], z - Z.z[i]),
      z,
      Math.hypot(x - Z.x[i], z - Z.z[i]),
      CANTICLE.bolt,
    );
  else EV.emit(E.rankStrike, x, Z.yaw[i], z, Z.sc[i], rank);
}

/** The mark a ranked zombie's blow leaves on the soldier it hits. */
export function rankBurst(i: number, target: Soldier): void {
  const rank = Z.rank[i];
  if (rank === ZRANK.bloat || rank === ZRANK.breaker) return;
  EV.emit(E.rankStrike, target.x, Z.yaw[i], target.z, Z.sc[i], rank);
}
