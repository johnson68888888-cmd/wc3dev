// Staggered retargeting for active and dormant zombies.
import { ZOMBIE } from '../data/zombies.ts';
import { G } from '../sim/game-state.ts';
import { fDist } from '../world/flow.ts';
import { cellIdx } from '../world/grid.ts';
import { soldierNear } from './guard.ts';
import { Z, zWake } from './zombies.ts';
/** Next think of zombie i in base × [1, 2), base by state, hashed from (i, step) rather than drawn from a stream.
 *  No double crosses a call (a returned draw or a passed base): V8 boxes those when it doesn't inline, ~5 KB a step. */
export function rethink(i: number, dormant: boolean): void {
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
