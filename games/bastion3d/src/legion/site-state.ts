// Economic sites have no production queue. The recycler and gate run briefly after an actual delivery.
import { worksAt } from '../ai/horde-orders.ts';
import { horde } from '../ai/horde-state.ts';
import { BLD, type Building } from '../buildings/buildings.ts';
import { INDUSTRY } from '../data/horde-industry.ts';
import { G, wallet } from '../sim/game-state.ts';

const workingUntil = new WeakMap<Building, number>();
export function fedSite(id: number): void {
  const b = BLD[id];
  if (b?.alive) workingUntil.set(b, G.time + 4);
}
const goods = ['essence', 'bone', 'soul'] as const;
export function siteRunning(b: Building): boolean {
  if (!b.done || !b.alive) return false;
  const key = b.def.key;
  if (key === 'R05' || key === 'T05') return G.time < (workingUntil.get(b) ?? 0);
  if (key === 'R01' || key === 'R02' || key === 'R03') {
    const h = horde();
    if (!h?.full) return false;
    const i = key === 'R01' ? 0 : key === 'R02' ? 1 : 2;
    return wallet(b.f)[goods[i]] < INDUSTRY.cap[i] + h.industry.stores * INDUSTRY.store[i];
  }
  const job = worksAt(b.id);
  return !!job && !job.retry;
}
