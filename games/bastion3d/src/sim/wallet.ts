// Paying from a faction's wallet (sim/game-state.ts G.wallet): can it afford a gold and wood cost, pay it, refund it;
// the player's funds for the placement preview.

import { HUMAN } from './faction.ts';
import { G, type Wallet, wallet } from './game-state.ts';

type GoldWood = Readonly<Pick<Wallet, 'gold' | 'wood'>>;

/** Faction f has `n` times cost c. */
export const canPay = (f: number, c: GoldWood, n = 1): boolean =>
  wallet(f).gold >= c.gold * n && wallet(f).wood >= c.wood * n;

/** Faction f pays cost c (a negative `sign` gives it back). */
export function pay(f: number, c: GoldWood, sign = 1): void {
  G.wallet[f].gold -= c.gold * sign;
  G.wallet[f].wood -= c.wood * sign;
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
