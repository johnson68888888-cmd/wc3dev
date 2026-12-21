// The crowned stag's state: at most one per map. The picture is drawn from it too, so a paused, loaded or replayed
// match shows the same thorns.
import type { Hasher } from '@wc3dev/core';
import type { FactionId } from '../data/factions.ts';
import { STAG_CASTS } from '../data/thornwood-skills.ts';
import type { SoldierId, ZombieId } from '../sim/ids.ts';

/** Where and when (sim time of the strike) each skill was last cast, and how far a charge ran. */
export interface CastMark {
  x: number;
  z: number;
  yaw: number;
  at: number;
  run: number;
}

export function stagState(camp: number, wild: ZombieId, f: FactionId) {
  return {
    camp,
    wild,
    ally: -1 as SoldierId | -1,
    slot: -1,
    broken: [] as ZombieId[],
    breakUntil: 0,
    f,
    /** His place, kept for the aura; false once he is dead. */
    alive: true,
    x: 0,
    z: 0,
    /** STAG_CASTS row being cast (-1: none) and its clock, s. */
    cast: -1,
    age: 0,
    /** Seconds before he may cast again at all, and each skill's cooldown. */
    rest: 0,
    wait: STAG_CASTS.map(() => 0),
    marks: STAG_CASTS.map((): CastMark => ({ x: 0, z: 0, yaw: 0, at: -100, run: 0 })),
    /** Soldiers this cast has struck: each is hit once. */
    struck: [] as (SoldierId | ZombieId)[],
  };
}
export type StagState = ReturnType<typeof stagState>;

export function stagHash(h: Hasher, c: StagState | null): void {
  if (!c) return;
  h.num(c.camp).num(c.wild).num(c.f).num(+c.alive).num(c.x).num(c.z).num(c.cast).num(c.age).num(c.rest);
  if (c.ally !== -1) {
    h.num(c.ally).num(c.slot).num(c.breakUntil);
    for (const id of c.broken) h.num(id);
  }
  for (const t of c.wait) h.num(t);
  for (const m of c.marks) h.num(m.x).num(m.z).num(m.yaw).num(m.at).num(m.run);
  for (const id of c.struck) h.num(id);
}
