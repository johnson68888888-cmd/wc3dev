// The horde commander's commands (ai/horde.ts issues them unlogged, as the horde faction): pick a side for the wave
// being planned, release a squad, research a mutation, or start (src >= 0) or end (src -1) the rot lane to a new nest's
// spot. Only the horde faction may issue them (sim/command-guard.ts).

import { hypot } from '@wc3dev/core';
import { BLD, type Building } from '../buildings/buildings.ts';
import { dropLane } from '../buildings/rot.ts';
import { INDUSTRY as I } from '../data/horde-industry.ts';
import type { MutationKey } from '../data/mutations.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import type { BuildingId } from '../sim/ids.ts';
import { why } from '../sim/reason.ts';
import { deposit, spaceFor } from '../sim/storage.ts';
import { CAMP } from '../world/grid.ts';
import { HOLD } from '../zombies/squads.ts';
import { Z, ZSTATE } from '../zombies/zombies.ts';
import { assemble } from './horde-field.ts';
import type { Product } from './horde-industry-state.ts';
import { workApply, workCheck } from './horde-orders.ts';
import { mutationApply, mutationCheck } from './horde-research.ts';
import { HORDE_F, horde } from './horde-state.ts';

export type HordeCmd =
  | { t: 'horde'; op: 'work'; site: BuildingId; product: Product }
  | { t: 'horde'; op: 'offer' }
  | { t: 'horde'; op: 'pick'; side: number }
  | { t: 'horde'; op: 'charge'; sq: number }
  | { t: 'horde'; op: 'mutate'; pool: BuildingId; key: MutationKey }
  | { t: 'horde'; op: 'lane'; src: number; x: number; z: number };

/** Sides waves may come from on this map (a hand-made map may close some). */
export const openSides = (): readonly number[] => LAYER.doc?.waveSides ?? [0, 1, 2, 3];

export function hordeCheck(c: HordeCmd): string {
  const h = horde();
  if (!h) return why('notYours');
  if (c.op === 'offer')
    return h.full &&
      !G.finalSpawned &&
      h.industry.nextOffering <= G.time &&
      spaceFor(HORDE_F, 'soul') >= I.offering &&
      offering() >= 0 &&
      BLD.some((b) => b.alive && b.done && b.f === HORDE_F && b.def.key === 'T03')
      ? ''
      : why('badMutation');
  if (c.op === 'work') return workCheck(c.site, c.product);
  if (c.op === 'pick') return openSides().includes(c.side) && !h.picks.includes(c.side) ? '' : why('badSide');
  if (c.op === 'mutate') return mutationCheck(c.pool, c.key);
  if (c.op === 'lane') return laneCheck(c.src, c.x, c.z);
  return Number.isInteger(c.sq) && h.sq[c.sq]?.hold ? '' : why('badSquad');
}

export function hordeApply(c: HordeCmd): void {
  const h = horde();
  if (!h) return;
  if (c.op === 'offer') {
    G.spawnQ.splice(offering(), 1);
    deposit(HORDE_F, 'soul', I.offering);
    h.industry.nextOffering = G.time + I.forward;
    return;
  }
  if (c.op === 'work') {
    workApply(c.site, c.product);
    return;
  }
  if (c.op === 'pick') {
    h.picks.push(c.side);
    return;
  }
  if (c.op === 'mutate') {
    mutationApply(c.pool, c.key);
    return;
  }
  if (c.op === 'lane') {
    laneApply(c.src, c.x, c.z);
    return;
  }
  const s = h.sq[c.sq];
  if (s.nest !== undefined && BLD[s.nest].host) assemble(h, c.sq);
  s.hold = false;
  if (s.nest === undefined) HOLD[c.sq + 1] = -1;
  let n = 0;
  let x = 0;
  let z = 0;
  for (let i = 0; i < Z.n; i++)
    if (Z.sq[i] === c.sq + 1 && Z.state[i] !== ZSTATE.dying) {
      x += Z.x[i];
      z += Z.z[i];
      n++;
    }
  if (n) EV.emit(E.hordeCharge, x / n, 0, z / n, s.side, n);
}

/** A lane starts from a standing nest of the horde's while none is out; src -1 ends the one out. */
function laneCheck(src: number, x: number, z: number): string {
  const h = horde();
  if (src < 0) return h?.lane ? '' : why('badLane');
  const b = BLD[src];
  const ok =
    h?.full &&
    !h.lane &&
    b?.alive &&
    b.done &&
    b.f === HORDE_F &&
    (b.def.key === 'hive' || b.def.key === 'nest') &&
    Number.isFinite(x + z);
  return ok ? '' : why('badLane');
}

function laneApply(src: number, x: number, z: number): void {
  const h = horde();
  if (!h) return;
  if (src < 0) {
    dropLane();
    return;
  }
  const b = BLD[src] as Building;
  h.lane = { src, x, z, len: 0, d: Math.max(1, hypot(x - b.x, z - b.z)) };
  EV.emit(E.rotSpread, x, 0, z, Math.round(Math.atan2(z - CAMP.z, x - CAMP.x) * 1000), src);
}

// Only a paid rankless hatchling can be offered, before it enters the field.
function offering() {
  return G.spawnQ.findIndex(
    (q) => q.at !== undefined && q.sq && !q.elite && BLD[q.at]?.alive && BLD[q.at]?.f === HORDE_F,
  );
}
