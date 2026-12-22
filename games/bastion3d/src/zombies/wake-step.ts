// Staggered retargeting for active and dormant zombies.
import { KNELL, verseAt } from '../data/father.ts';
import { hostType } from '../data/legion.ts';
import { SPITTER, siegeRange, ZOMBIE, ZRANK } from '../data/zombies.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { G } from '../sim/game-state.ts';
import { SOL } from '../units/units.ts';
import { fDist } from '../world/flow.ts';
import { cellIdx } from '../world/grid.ts';
import { nearestSoldier, soldierNear } from './guard.ts';
import { castTarget } from './siege-cast.ts';
import { Z, zWake } from './zombies.ts';

/** Next think of zombie i in base × [1, 2), base by state, hashed from (i, step) rather than drawn from a stream.
 *  No double crosses a call (a returned draw or a passed base): V8 boxes those when it doesn't inline, ~5 KB a step. */
function rethink(i: number, dormant: boolean): void {
  const base = dormant ? ZOMBIE.think : ZOMBIE.retarget;
  const h = Math.imul((i + 1) ^ Math.imul(G.step, 0x9e3779b1), 0x85ebca6b);
  Z.think[i] = base + base * (((h ^ (h >>> 13)) >>> 0) / 4294967296);
}
/** Dormant: count down a staggered alarm, else now and then check for the flow field or soldiers nearby. */
export function dormantStep(i: number, dt: number): void {
  Z.mt[i] += dt;
  if (Z.wakeT[i] > 0) {
    Z.wakeT[i] -= dt;
    if (Z.wakeT[i] <= 0) zWake(i, !Z.camp[i]);
    return;
  }
  Z.think[i] -= dt;
  if (Z.think[i] > 0) return;
  rethink(i, true);
  const c = cellIdx(Z.x[i], Z.z[i]);
  if ((!Z.camp[i] && c >= 0 && fDist[c] < ZOMBIE.wakeFlow) || soldierNear(i)) zWake(i);
}

export function pickTarget(i: number, dt: number): void {
  Z.think[i] -= dt;
  const father = Z.rank[i] === ZRANK.father;
  const lost = father && Z.tgt[i] >= 0 && !SOL[Z.tgt[i]]?.alive;
  if (Z.think[i] > 0 && !lost) return;
  // Keep the announced target through windup. If it dies, never move a pending Knell to a bystander.
  if (father && Z.mode[i] === ANIM.attack && Z.tgt[i] >= 0 && Z.mt[i] < verseAt(Z.mt[i]).hit) {
    if (!lost) return;
    if (Z.mt[i] >= KNELL.start) Z.mt[i] = 0;
  }
  if (Z.rank[i] === ZRANK.spitter) Z.think[i] = SPITTER.think;
  else rethink(i, false);
  const slot = nearestSoldier(i);
  const range = castRange(i);
  const next = range ? castTarget(i, slot, range) : slot;
  if (next !== Z.tgt[i] && (next < -1 || Z.tgt[i] < -1)) Z.mode[i] = ANIM.idle;
  Z.tgt[i] = next;
}

export function castRange(i: number): number {
  return hostType(Z.host[i])?.range ?? siegeRange(Z.rank[i]);
}
