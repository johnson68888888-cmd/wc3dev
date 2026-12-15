// Horde kill income, the reserve for nests, and the effects of completed research. No entity store imports.
import { HORDE_TABLE, TROOPS } from '../data/horde-buildings.ts';
import { MUTATIONS } from '../data/mutations.ts';
import { E, EV } from '../sim/events.ts';
import { HUMAN } from '../sim/faction.ts';
import { wallet } from '../sim/game-state.ts';
import type { BuildingId } from '../sim/ids.ts';
import { HORDE_F, horde, hordeFull } from './horde-state.ts';

export const hordeReserve = (): number => TROOPS.keep + (horde()?.lane ? HORDE_TABLE.nest.essence : 0);

/** Derived only: one read per hit, including for zombies already alive. */
const effects = { pierce: 1, fire: 1, building: 1, feed: 1, rams: false };
export function refreshMutations(): void {
  const done = horde()?.mutations;
  effects.pierce = done?.includes('hide') ? MUTATIONS.hide.factor : 1;
  effects.fire = done?.includes('fireproof') ? MUTATIONS.fireproof.factor : 1;
  effects.rams = done?.includes('siege') ?? false;
  effects.building = effects.rams ? MUTATIONS.siege.factor : 1;
  effects.feed = done?.includes('infection') ? MUTATIONS.infection.factor : 1;
}

export const sendsRams = (): boolean => effects.rams;
export const mutationBuilding = (f: number): number => (f === HORDE_F ? effects.building : 1);
export const mutationTake = (f: number, pierce: boolean, fire: boolean): number =>
  f === HORDE_F ? (pierce ? effects.pierce : 1) * (fire ? effects.fire : 1) : 1;

/** Only the source of the fatal hit earns essence. No credit follows a target into fire or demolition. */
export function feedHorde(source: number, victim: number, amount: number, x: number, z: number): void {
  if (source !== HORDE_F || victim !== HUMAN || !hordeFull() || !amount) return;
  const gain = amount * effects.feed;
  wallet(HORDE_F).essence += gain;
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
