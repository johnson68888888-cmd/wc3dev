// One guardian per canyon. The contract shares its spell clock with the recruited incarnation.
import type { Hasher } from '@wc3dev/core';
import type { Spell } from '../data/caldera.ts';
import type { SoldierId, ZombieId } from '../sim/ids.ts';

interface Contact {
  seen: number;
  inside: boolean;
  exposure: number;
  hit: boolean;
}

export function furnaceState(camp: number, wild: ZombieId) {
  return {
    camp,
    wild,
    slot: -1,
    ally: -1 as SoldierId | -1,
    spell: null as Spell | null,
    next: 0,
    yaw: 0,
    age: 0,
    wait: 0,
    contacts: {} as Record<number, Contact>,
  };
}
export type FurnaceState = ReturnType<typeof furnaceState>;

export function furnaceHash(h: Hasher, fire: FurnaceState | null): void {
  if (fire) {
    h.num(fire.camp)
      .num(fire.wild)
      .num(fire.slot)
      .num(fire.ally)
      .str(fire.spell ?? '')
      .num(fire.yaw)
      .num(fire.next)
      .num(fire.age)
      .num(fire.wait);
    for (const key in fire.contacts) {
      const c = fire.contacts[key];
      h.num(+key).num(c.seen).num(c.exposure).num(+c.hit).num(+c.inside);
    }
  }
}
