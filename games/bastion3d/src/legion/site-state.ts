// Economic sites have no production queue. The recycler and gate run briefly after an actual delivery.
import { worksAt } from '../ai/horde-orders.ts';
import { horde } from '../ai/horde-state.ts';
import { BLD, type Building } from '../buildings/buildings.ts';
import { inspectable } from '../buildings/scout.ts';
import { STORAGE } from '../data/storage.ts';
import { G } from '../sim/game-state.ts';
import { fullness, spaceFor } from '../sim/storage.ts';

const workingUntil = new WeakMap<Building, number>();
export function fedSite(id: number): void {
  const b = BLD[id];
  if (b?.alive) workingUntil.set(b, G.time + 4);
}
const goods = ['essence', 'bone', 'soul'] as const;
function filled(b: Building) {
  return inspectable(b) && goods.some((k) => fullness(b.f, k) >= STORAGE.expand);
}
export function siteRunning(b: Building): boolean {
  if (!b.done || !b.alive) return false;
  const key = b.def.key;
  if (key === 'R04') return filled(b);
  if (key === 'R05' || key === 'T05') return G.time < (workingUntil.get(b) ?? 0);
  if (key === 'R01' || key === 'R02' || key === 'R03') {
    const h = horde();
    if (!h?.full) return false;
    const i = Number(key[2]) - 1;
    return spaceFor(b.f, goods[i]) > 0;
  }
  const job = worksAt(b.id);
  return !!job && !job.retry;
}
