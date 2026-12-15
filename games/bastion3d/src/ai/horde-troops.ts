// Troops the horde buys at its nests (design/horde-buildings.md 6): when a wave starts, essence above what the horde
// keeps for building buys zombies that come out of the nests' doors over a few seconds and head for the player like
// the wave. A nest with a grown spawning pool sends more fat ones.

import { BLD, type Building } from '../buildings/buildings.ts';
import { NESTS, TROOPS } from '../data/horde-buildings.ts';
import { MUTATIONS } from '../data/mutations.ts';
import { ZRANK, ZTYPE } from '../data/zombies.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import { hordeReserve, sendsRams } from './horde-economy.ts';
import { HORDE_F, horde } from './horde-state.ts';

const H = HORDE_F;
const grownNest = (b: Building): boolean => b.alive && b.done && b.f === H && b.def.terr > 0;
const hasPool = (n: Building): boolean =>
  BLD.some(
    (b) => b.alive && b.done && b.f === H && b.def.key === 'pool' && Math.hypot(b.x - n.x, b.z - n.z) <= n.def.terr + 3,
  );

/** One roll, with rams taking a share of the walkers only. */
function buy(nest: Building, pool: boolean, wave: number, t: number, keep: number): boolean {
  const u = SR.ai();
  const fat = TROOPS.fat * (pool ? TROOPS.poolMul : 1);
  const type = u < fat ? ZTYPE.fat : u < fat + TROOPS.runner ? ZTYPE.runner : ZTYPE.walker;
  const ram = type === ZTYPE.walker && sendsRams() && u < fat + TROOPS.runner + MUTATIONS.siege.ramShare;
  const cost = ram ? MUTATIONS.siege.ramCost : TROOPS.cost[type];
  const w = wallet(H);
  if (w.essence - cost < keep) return false;
  w.essence -= cost;
  G.spawnQ.push({ side: 0, type, t, elite: ram ? ZRANK.ram : ZRANK.none, wave, at: nest.id });
  return true;
}

/** Wave k starts: each grown nest in turn buys a troop while essence lasts above the kept amount, up to TROOPS.max a
 *  nest; they are queued to come out of its door. */
export function nestTroops(k: number): void {
  const h = horde();
  if (!h?.full) return;
  const nests = BLD.filter(grownNest).slice(0, NESTS.max);
  const pools = nests.map(hasPool);
  const keep = hordeReserve();
  for (let round = 0; round < TROOPS.max; round++) {
    const t = G.time + (round / TROOPS.max) * TROOPS.spread;
    for (let n = 0; n < nests.length; n++) if (!buy(nests[n], pools[n], k, t, keep)) return;
  }
}
