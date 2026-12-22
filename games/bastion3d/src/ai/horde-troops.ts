// Troops the horde buys at its nests (design/horde-buildings.md 6): at the warning, essence above what the horde
// keeps for building buys zombies that come out of the nests' doors over a few seconds and head for the player like
// the wave. A nest with a grown spawning pool sends more fat ones. Essence piled past a surge buys a raid by night.

import { nestDoor } from '../boss/boss-lair.ts';
import { BLD, type Building } from '../buildings/buildings.ts';
import { nearPost } from '../buildings/outposts.ts';
import { NESTS, TROOPS } from '../data/horde-buildings.ts';
import { INDUSTRY as I } from '../data/horde-industry.ts';
import { MUTATIONS } from '../data/mutations.ts';
import { waveLimit } from '../data/rules.ts';
import { WITCH } from '../data/siege.ts';
import { ZRANK, ZTYPE } from '../data/zombies.ts';
import { E, EV } from '../sim/events.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import { cellIdx } from '../world/grid.ts';
import { Z, ZSTATE, zRowOf } from '../zombies/zombies.ts';
import { hordeReserve, sendsRams } from './horde-economy.ts';
import { hordeMay, planRow } from './horde-plan.ts';
import { HORDE_F, horde, hordeTier } from './horde-state.ts';

const H = HORDE_F;
const grownNest = (b: Building): boolean =>
  b.alive && b.done && b.f === H && (b.def.key === 'hive' || b.def.key === 'nest');
const hasPool = (n: Building): boolean =>
  BLD.some(
    (b) => b.alive && b.done && b.f === H && b.def.key === 'pool' && Math.hypot(b.x - n.x, b.z - n.z) <= n.def.terr + 3,
  );

/** Attach one caster behind a departing squad. A pit has first claim on local bodies. */
function escort(n: Building, k: number, t: number, keep: number): void {
  const sq = slots[n.id];
  const h = horde();
  if (!sq || !h || G.diff < 2.2 || k < WITCH.from || nearPost(n, 'pit')) return;
  const s = G.siege;
  if (s.boughtWave !== k) {
    s.boughtWave = k;
    s.bought = 0;
  }
  if (s.bought >= WITCH.max || wallet(H).essence < keep + WITCH.price) return;
  wallet(H).essence -= WITCH.price;
  s.bought++;
  G.spawnQ.push({ side: h.picks[0] ?? 0, type: ZTYPE.walker, t: t + 0.2, elite: ZRANK.witch, wave: k, at: n.id, sq });
}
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

function hatch(n: Building, wave: number, keep: number): void {
  const h = horde();
  const cost = MUTATIONS.hatch.cost;
  if (n.def.key !== 'nest' || !h?.mutations.includes('hatch') || wallet(H).essence < keep + cost) return;
  const i = zRowOf(G.siege.brood?.[n.id] ?? 0, -1);
  if (i >= 0 && Z.state[i] !== ZSTATE.dying) return;
  if (G.spawnQ.some((q) => q.at === n.id && (q.elite === ZRANK.leader || q.elite === ZRANK.champion))) return;
  wallet(H).essence -= cost;
  const elite = (wave + n.id) % 2 === 0 ? ZRANK.leader : ZRANK.champion;
  G.spawnQ.push({ side: h.picks[0] ?? 0, type: ZTYPE.fat, t: G.time, elite, wave, at: n.id });
}

/** Each grown nest in turn buys a troop while essence lasts above `keep`, up to TROOPS.max a nest; they are
 *  queued to come out of its door. */
function buyRounds(k: number, keep: number): void {
  const nests = BLD.filter(grownNest).slice(0, NESTS.max);
  const portal = forwardDoor(nests);
  divert(nests, portal);
  const pools = nests.map(hasPool);
  for (const n of nests) hatch(n, k, keep);
  for (let round = 0; round < I.rounds[hordeTier()]; round++) {
    if (round % TROOPS.group === 0) slots.length = 0;
    const t = G.time + (round / TROOPS.max) * TROOPS.spread;
    for (let n = 0; n < nests.length; n++) {
      if (!buy(nests[n], pools[n], k, t, keep)) return;
      if (portal === nests[n]) gateUsed(nests[n]);

      if (endOfGroup(round)) escort(nests[n], k, t, keep);
    }
  }
}

/** Wave k is announced: the nests buy troops with the essence above what the horde keeps for building; for the final
 *  wave it keeps nothing (no nest grows after it). */
export function nestTroops(k: number): void {
  const h = horde();
  if (!h?.full) return;
  buyRounds(k, k >= waveLimit(G.rules) ? 0 : hordeReserve());
}

/** Up to n troops out of nest's door now, while essence lasts above `keep`; false once it ran out. */
export function buyAt(nest: Building, n: number, keep: number): boolean {
  slots.length = 0;
  const pool = hasPool(nest);
  for (let k = 0; k < n; k++) if (!buy(nest, pool, G.wave, G.time + k * 0.3, keep)) return false;
  return true;
}

/** Essence piled up past TROOPS.surge over the reserve (no warning left to spend it, as after the final wave) goes
 *  into a raid by night: the same troops, which charge from their doors at once when no wave is being gathered. */
export function surge(): void {
  const h = horde();
  if (!h?.full || G.finalSpawned || !G.night || G.over || !hordeMay('surge')) return;
  if (wallet(H).essence < hordeReserve() + planRow().surge) return;
  raid(hordeReserve());
}

/** All essence above `keep` into troops from every nest's door, charging at once. */
export function raid(keep: number): void {
  buyRounds(G.wave, keep);
  G.spawnQ.sort((a, b) => a.t - b.t);
}

function forwardDoor(nests: Building[]) {
  const r = horde()?.industry;
  if (!r || r.nextGate > G.time || nests.length < 2) return;
  const portal = BLD.find((b) => b.f === H && b.alive && b.done && b.def.key === 'T05');
  if (!portal || !nestDoor(portal.id)) return;
  return portal;
}

function divert(nests: Building[], portal?: Building) {
  if (!portal) return;
  const j = nests.findIndex((n) => n.def.key === 'nest');
  if (j >= 0) nests[j] = portal;
}
function gateUsed(portal: Building) {
  const r = horde()?.industry;
  if (!r) return;
  if (r.nextGate <= G.time) EV.emit(E.siteFed, portal.x, 0, portal.z, 0, portal.id);
  r.nextGate = G.time + I.forward;
}

function endOfGroup(round: number) {
  return (round + 1) % TROOPS.group === 0 || round === TROOPS.max - 1;
}
