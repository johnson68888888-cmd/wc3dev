// Troops the horde buys at its nests (design/horde-buildings.md 6): at the warning, essence above what the horde
// keeps for building buys zombies that come out of the nests' doors over a few seconds and head for the player like
// the wave. A nest with a grown spawning pool sends more fat ones. Essence piled past a surge buys a raid by night.

import { nestDoor } from '../boss/boss-lair.ts';
import { BLD, type Building } from '../buildings/buildings.ts';
import { NESTS, TROOPS } from '../data/horde-buildings.ts';
import { MUTATIONS } from '../data/mutations.ts';
import { ZRANK, ZTYPE } from '../data/zombies.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import { cellIdx } from '../world/grid.ts';
import { hordeReserve, sendsRams } from './horde-economy.ts';
import { hordeMay, planRow } from './horde-plan.ts';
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
  const h = horde();
  if (!h) return false;
  const side = h.picks[0] ?? 0;
  if (!slots[nest.id]) {
    const door = nestDoor(nest.id);
    const rally = door ? cellIdx(door.x, door.z) : -1;
    slots[nest.id] = h.sq.push({ side, hold: true, nest: nest.id, rally, t: -1 });
  }
  G.spawnQ.push({ side, type, t, elite: ram ? ZRANK.ram : ZRANK.none, wave, at: nest.id, sq: slots[nest.id] });
  return true;
}

const slots: number[] = [];

/** Each grown nest in turn buys a troop while essence lasts above `keep`, up to TROOPS.max a nest; they are
 *  queued to come out of its door. */
function buyRounds(k: number, keep: number): void {
  const nests = BLD.filter(grownNest).slice(0, NESTS.max);
  const pools = nests.map(hasPool);
  for (let round = 0; round < TROOPS.max; round++) {
    if (round % TROOPS.group === 0) slots.length = 0;
    const t = G.time + (round / TROOPS.max) * TROOPS.spread;
    for (let n = 0; n < nests.length; n++) if (!buy(nests[n], pools[n], k, t, keep)) return;
  }
}

/** Wave k is announced: the nests buy troops with the essence above what the horde keeps for building. */
export function nestTroops(k: number): void {
  const h = horde();
  if (!h?.full) return;
  buyRounds(k, hordeReserve());
}

/** Essence piled up past TROOPS.surge over the reserve (no warning left to spend it, as after the final wave) goes
 *  into a raid by night: the same troops, which charge from their doors at once when no wave is being gathered. */
export function surge(): void {
  const h = horde();
  if (!h?.full || !G.night || G.over || !hordeMay('surge')) return;
  if (wallet(H).essence < hordeReserve() + planRow().surge) return;
  buyRounds(G.wave, hordeReserve());
  G.spawnQ.sort((a, b) => a.t - b.t);
}
