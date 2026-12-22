// Paying from a faction's wallet (sim/game-state.ts G.wallet): can it afford a cost (gold, wood, essence), pay it,
// refund it; the player's funds for the placement preview.

import type { Cost } from '../data/def-shape.ts';
import { HUMAN } from './faction.ts';
import { G, wallet } from './game-state.ts';

/** Faction f has `n` times cost c. */
export const canPay = (f: number, c: Readonly<Cost>, n = 1): boolean => {
  const w = wallet(f);
  return (
    w.gold >= c.gold * n &&
    w.wood >= c.wood * n &&
    w.essence >= (c.essence ?? 0) * n &&
    w.bone >= (c.bone ?? 0) * n &&
    w.soul >= (c.soul ?? 0) * n
  );
};

/** Faction f pays cost c (a negative `sign` gives it back). */
export function pay(f: number, c: Readonly<Cost>, sign = 1): void {
  const w = G.wallet[f];
  w.gold -= c.gold * sign;
  w.wood -= c.wood * sign;
  w.bone -= (c.bone ?? 0) * sign;
  w.soul -= (c.soul ?? 0) * sign;
  w.essence -= (c.essence ?? 0) * sign;
}

const funds = { gold: 0, wood: 0, popCap: 0, step: 0 };
/** The player's gold, wood and pop cap with the step, copied into one reused object (the placement preview's key). */
export function playerFunds(): typeof funds {
  funds.gold = wallet(HUMAN).gold;
  funds.wood = wallet(HUMAN).wood;
  funds.popCap = G.popCap[HUMAN];
  funds.step = G.step;
  return funds;
}
