// Troops the horde buys at its nests (design/horde-buildings.md 6): when a wave starts, essence above what the horde
// keeps for building buys zombies that come out of the nests' doors over a few seconds and head for the player like
// the wave. A nest with a grown spawning pool sends more fat ones.

import { BLD, type Building } from '../buildings/buildings.ts';
import { BDEF } from '../data/buildings.ts';
import { NESTS, TROOPS } from '../data/horde-buildings.ts';
import { ZTYPE } from '../data/zombies.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import type { ZType } from '../zombies/zombies.ts';
import { HORDE_F, horde } from './horde-state.ts';

const H = HORDE_F;
const grownNest = (b: Building): boolean => b.alive && b.done && b.f === H && b.def.terr > 0;
const hasPool = (n: Building): boolean =>
  BLD.some(
    (b) => b.alive && b.done && b.f === H && b.def.key === 'pool' && Math.hypot(b.x - n.x, b.z - n.z) <= n.def.terr + 3,
  );

/** A troop's type by the shares (fats times TROOPS.poolMul from a nest with a pool). */
function troopType(pool: boolean): ZType {
  const u = SR.ai();
  const fat = TROOPS.fat * (pool ? TROOPS.poolMul : 1);
  return u < fat ? ZTYPE.fat : u < fat + TROOPS.runner ? ZTYPE.runner : ZTYPE.walker;
}

/** Wave k starts: each grown nest in turn buys a troop while essence lasts above the kept amount, up to TROOPS.max a
 *  nest; they are queued to come out of its door. */
export function nestTroops(k: number): void {
  const h = horde();
  if (!h?.full) return;
  const nests = BLD.filter(grownNest).slice(0, NESTS.max);
  const pools = nests.map(hasPool);
  const w = wallet(H);
  const keep = TROOPS.keep + (h.lane ? (BDEF.nest.essence ?? 0) : 0);
  for (let round = 0; round < TROOPS.max; round++) {
    for (let n = 0; n < nests.length; n++) {
      const type = troopType(pools[n] as boolean);
      const cost = (TROOPS.cost as readonly number[])[type] ?? 0;
      if (w.essence - cost < keep) return;
      w.essence -= cost;
      const t = G.time + (round / TROOPS.max) * TROOPS.spread;
      G.spawnQ.push({ side: 0, type, t, elite: 0, wave: k, at: (nests[n] as Building).id });
    }
  }
}
