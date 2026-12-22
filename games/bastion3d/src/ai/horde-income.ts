// The same five-second settlement as city income, with saved fractional production.

import { BLD } from '../buildings/buildings.ts';
import { INDUSTRY as I } from '../data/horde-industry.ts';
import { G } from '../sim/game-state.ts';
import { deposit, depots } from '../sim/storage.ts';
import { HORDE_F, horde, hordeTier } from './horde-state.ts';

const goods = ['essence', 'bone', 'soul'] as const;
export function industryIncome(): void {
  const h = horde();
  if (!h?.full) return;
  h.industry.stores = depots(HORDE_F);
  const income = G.income[HORDE_F];
  for (const b of BLD) {
    if (!b.alive || !b.done || b.f !== HORDE_F) continue;
    switch (b.def.key) {
      case 'R01':
        income.essence += I.yield[0];
        break;
      case 'R02':
        income.bone += I.yield[1];
        break;
      case 'R03':
        income.soul += I.yield[2];
        break;
    }
  }
}
export function payIndustry(f: number): boolean {
  if (f !== HORDE_F) return false;
  const h = horde();
  if (!h?.full) return false;
  const r = h.industry;
  for (let i = 0; i < goods.length; i++) {
    const key = goods[i];
    const amount = G.income[f][key] * I.rate[hordeTier()] + r.remainder[i];
    r.remainder[i] = amount % 100;
    deposit(f, key, Math.floor(amount / 100));
  }
  return true;
}
