// Where a zombie stands to fight: its body, its reach, and the line the crowd behind may not push it over.
import { horde } from '../ai/horde-state.ts';
import { BODY, beyond, bodyOf, FATHER_SIZE, REACH, STAND, sizeOfGuard, sizeOfHost, sizeOfJob } from '../data/girth.ts';
import { guardOf } from '../data/hall-posts.ts';
import { guardReach, ZRANK, ZT } from '../data/zombies.ts';
import { ringOf } from '../heroes/shield-ring.ts';
import { SOL, type Soldier } from '../units/units.ts';
import { Z } from './zombies.ts';

/** Index of zombie i's size in data/girth.ts. */
export function sizeOf(i: number): number {
  if (Z.host[i]) return sizeOfHost(Z.host[i]);
  const helper = Z.duty[i] ? horde()?.industry.helpers[Z.duty[i] - 1] : undefined;
  if (helper) return sizeOfJob(helper.job);
  if (Z.rank[i] === ZRANK.father) return FATHER_SIZE;
  const guard = guardOf(Z.rank[i]);
  return guard ? sizeOfGuard(guard) : Z.type[i];
}
// Plain walkers, runners and fat zombies have a fixed reach. Ranked attacks and duty assignments are dynamic.
const BASIC = Float64Array.from(ZT, (t) => guardReach(ZRANK.none, 1, t.rad));
function attackRange(i: number): number {
  const rank = Z.rank[i];
  if (!(rank | Z.host[i] | Z.duty[i])) return BASIC[Z.type[i]];
  return REACH[sizeOf(i)] || guardReach(rank, Z.sc[i], ZT[Z.type[i]].rad);
}

/** Distance between the centres of zombie i and `s` within which its blow lands. */
export function reachTo(i: number, s: Soldier): number {
  return attackRange(i) + ringOf(s) + beyond(s.def);
}
/** Nearest it comes to `s` on its own feet or by the push of others. */
export function standOff(i: number, s: Soldier): number {
  if (!guardOf(Z.rank[i])) {
    const extra = beyond(s.def);
    const reach = attackRange(i) + ringOf(s) + extra;
    if (reach < STAND.ranged + extra) return reach - STAND.slack;
  }
  return BODY[sizeOf(i)] + bodyOf(s.def);
}

/** Takes out of `push` (x, z) whatever would drive zombie i into the soldier it fights, and backs it off when it
 *  stands too near. */
export function holdLine(i: number, push: Float64Array): void {
  const s = SOL[Z.tgt[i]];
  if (!s?.alive) return;
  const dx = s.x - Z.x[i];
  const dz = s.z - Z.z[i];
  const d = Math.sqrt(dx * dx + dz * dz);
  const near = standOff(i, s) - d;
  if (near <= 0 || d < 1e-3) return;
  const inward = Math.max(0, (push[0] * dx + push[1] * dz) / d) + near;
  push[0] -= (dx / d) * inward;
  push[1] -= (dz / d) * inward;
}
