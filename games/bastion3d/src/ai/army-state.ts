// The commander view, unspent quotas and squad membership, present only during full delegation.

import { PHASE } from '../data/army.ts';
import type { Cost } from '../data/buildings.ts';

const purse = (): Cost => ({ gold: 0, wood: 0 });
/** edge: how far from the command center the side's outermost own building reaches (m) */
const sector = () => ({ pressure: 0, fire: 0, threat: 0, tower: -1, edge: 0, distance: 0, x: 0, z: 0 });
export type Sector = ReturnType<typeof sector>;

export function freshArmy(previous: boolean) {
  return {
    previous,
    phase: PHASE.grow as number,
    thinks: 0,
    front: 0,
    breach: -1,
    sides: Array.from({ length: 4 }, sector),
    city: purse(),
    recruit: purse(),
    hero: purse(),
    // Slot identity protects against soldier slot reuse, including after garrison release.
    ids: [] as number[],
    squad: [] as number[],
    camp: -1,
    nest: -1,
    away: false,
    /** the whole army (past each squad's home guard) marches on camp / nest, not only the sortie squad */
    push: false,
    /** Siege observation window and regroup deadline (simulation seconds); `storm`: out for the hive, day or night. */
    siege: { target: -1, since: 0, hp: 0, until: 0, release: false, storm: false },
    patrol: {
      returning: [] as number[],
      hunt: {
        committed: false,
        searches: 0,
        target: -1,
        x: 0,
        z: 0,
        seen: -1,
        at: 0,
        ids: [] as number[],
        until: 0,
        attempts: 0,
      },
      far: { id: -1, wing: [] as number[], focus: -1, until: 0, x: 0, z: 0, sector: 0 },
      ids: [] as number[],
      x: 0,
      z: 0,
      lead: -1,
      step: 0,
      next: 0,
      until: 0,
      focus: -1,
      trips: 0,
      attacks: 0,
    },
    /** The crew out for a landmark: which one, whether it fights for it, has gathered, whom it shoots
     *  at, and until when it may try;
     *  how far each landmark is on foot, measured this wave. */
    claim: { site: -1, ids: [] as number[], raid: false, met: false, until: 0, foe: 0, wave: -1, ways: [] as number[] },
    sorties: 0,
    orders: 0,
  };
}
export type ArmyState = ReturnType<typeof freshArmy>;
