// Spawning pool jobs in the horde's saved state: payment on start, cancellation at destruction, permanent on finish.

import { BLD, type Building } from '../buildings/buildings.ts';
import { MUTATION_KEYS, MUTATIONS, type MutationKey } from '../data/mutations.ts';
import { E, EV } from '../sim/events.ts';
import { G, wallet } from '../sim/game-state.ts';
import type { BuildingId } from '../sim/ids.ts';
import { why } from '../sim/reason.ts';
import { inSight } from '../world/vision.ts';
import type { Horde } from './faction-state.ts';
import { mutationFull, refreshMutations } from './horde-economy.ts';
import { HORDE_F, horde } from './horde-state.ts';

export function poolJob(pool: BuildingId): Horde['research'][number] | undefined {
  const jobs = horde()?.research;
  if (jobs) for (let i = 0; i < jobs.length; i++) if (jobs[i].pool === pool) return jobs[i];
  return undefined;
}

export function idlePool(b: Building | undefined): b is Building {
  return !!b?.alive && b.done && b.f === HORDE_F && b.def.key === 'pool' && !poolJob(b.id);
}

export function newMutation(h: Horde, key: MutationKey): boolean {
  if (mutationFull(h) || h.mutations.includes(key)) return false;
  for (const job of h.research) if (job.key === key) return false;
  return true;
}

export function mutationCheck(pool: BuildingId, key: MutationKey): string {
  const h = horde();
  if (!h?.full || !idlePool(BLD[pool]) || !MUTATION_KEYS.includes(key) || !newMutation(h, key))
    return why('badMutation');
  return wallet(HORDE_F).essence < MUTATIONS[key].essence ? why('noRes') : '';
}

export function mutationApply(pool: BuildingId, key: MutationKey): void {
  const h = horde();
  if (!h) return;
  const d = MUTATIONS[key];
  const b = BLD[pool];
  if (inSight(b.x, b.z)) EV.emit(E.mutationStart, b.x, 0, b.z, 0, MUTATION_KEYS.indexOf(key));
  wallet(HORDE_F).essence -= d.essence;
  h.research.push({ pool, key, end: G.time + d.time });
}

export function mutationStep(dt: number): void {
  const h = horde();
  if (!h?.research.length) return;
  let n = 0;
  for (let i = 0; i < h.research.length; i++) {
    const job = h.research[i];
    // Finish on the nearest fixed step even when accumulated time falls a fraction short.
    if (job.end - G.time > dt / 2) h.research[n++] = job;
    else {
      h.mutations.push(job.key);
      if (job.key === 'giantnest') G.dirtyEco = true;
      const pool = BLD[job.pool];
      EV.emit(E.mutated, pool.x, 0, pool.z, 0, MUTATION_KEYS.indexOf(job.key));
    }
  }
  if (n === h.research.length) return;
  h.research.length = n;
  refreshMutations();
}
