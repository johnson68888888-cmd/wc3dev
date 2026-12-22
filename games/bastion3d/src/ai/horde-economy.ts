// Horde kill income, the reserve for nests, and the effects of completed research. No entity store imports.

import type { AtkType } from '../data/damage.ts';
import { HELL } from '../data/game.ts';
import { HORDE_TABLE, TROOPS } from '../data/horde-buildings.ts';
import { MUTATION_CAP, MUTATIONS } from '../data/mutations.ts';
import { refineMul, type TechKey } from '../data/research.ts';
import { E, EV } from '../sim/events.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import type { BuildingId } from '../sim/ids.ts';
import { deposit } from '../sim/storage.ts';
import type { Horde } from './faction-state.ts';
import { HORDE_F, horde, hordeFull } from './horde-state.ts';

export const hordeReserve = (): number =>
  (horde()?.industry.tech.length ? 350 : TROOPS.keep) + (horde()?.lane ? HORDE_TABLE.nest.essence : 0);

/** Derived only: one read per hit, including for zombies already alive. */
const effects = {
  magic: 1,
  normal: 1,
  chill: 1,
  growth: 1,
  pierce: 1,
  fire: 1,
  building: 1,
  feed: 1,
  rams: false,
  weapon: 1,
  armor: 1,
  fort: 1,
};
export function refreshMutations(): void {
  const h = horde();
  const done = h?.mutations;
  const craft = h?.industry.refined;
  effects.weapon = refineMul(craft?.weapon ?? 0);
  effects.armor = refineMul(craft?.armor ?? 0);
  effects.fort = refineMul(craft?.fort ?? 0);
  effects.magic = done?.includes('coldbone') ? MUTATIONS.coldbone.factor : 1;
  effects.chill = done?.includes('coldbone') ? MUTATIONS.coldbone.chill : 1;
  effects.normal = done?.includes('rotblood') ? MUTATIONS.rotblood.factor : 1;
  effects.growth = done?.includes('giantnest') ? MUTATIONS.giantnest.factor : 1;
  effects.pierce = done?.includes('hide') ? MUTATIONS.hide.factor : 1;
  effects.fire = done?.includes('fireproof') ? MUTATIONS.fireproof.factor : 1;
  effects.rams = done?.includes('siege') ?? false;
  effects.building = effects.rams ? MUTATIONS.siege.factor : 1;
  effects.feed = done?.includes('infection') ? MUTATIONS.infection.factor : 1;
}

/** Faction f's refinement factor on a track, 1 for anyone but the horde (the player's: meta/tech-bonuses.ts). */
export const hordeRefined = (f: number, key: TechKey): number => (f === HORDE_F ? effects[key] : 1);
export const sendsRams = (): boolean => effects.rams;
export const mutationBuilding = (f: number): number => (f === HORDE_F ? effects.building : 1);
export const mutationFull = (h: Horde): boolean =>
  h.mutations.length + h.research.length >= (G.diff === HELL.v ? MUTATION_CAP.hell : MUTATION_CAP.nightmare);
export const chillScale = (f: number): number => (f === HORDE_F ? effects.chill : 1);
export const nestGrowth = (): number => effects.growth;
export const spikeShots = (key: string): number =>
  key === 'spike' && effects.growth > 1 ? MUTATIONS.giantnest.shots : 1;
export function mutationTake(f: number, atk: AtkType, fire: boolean): number {
  if (f !== HORDE_F) return 1;
  const factor = atk === 'magic' || atk === 'normal' || atk === 'pierce' ? effects[atk] : 1;
  return factor * (fire ? effects.fire : 1);
}

/** Only the source of the fatal hit earns essence. No credit follows a target into fire or demolition. */
export function feedHorde(source: number, victim: number, amount: number, x: number, z: number): void {
  if (source !== HORDE_F || victim !== HUMAN || !hordeFull() || !amount) return;
  const gain = deposit(HORDE_F, 'essence', amount * effects.feed);
  if (!gain) return;
  EV.emit(E.hordeFed, x, 0, z, gain);
}

/** A pool's job vanishes as soon as it falls, even between two thinks. */
export function losePool(pool: BuildingId): void {
  const jobs = horde()?.research;
  if (!jobs) return;
  for (let i = 0; i < jobs.length; i++)
    if (jobs[i].pool === pool) {
      jobs.splice(i, 1);
      return;
    }
}
export function cancelWork(id: BuildingId, x: number, z: number): void {
  const jobs = horde()?.industry.jobs;
  if (!jobs?.length) return;
  const j = jobs.findIndex((o) => o.site === id);
  if (j >= 0) {
    EV.emit(E.jobCancel, x, 0, z, jobs[j].serial, id);
    jobs.splice(j, 1);
  }
}
