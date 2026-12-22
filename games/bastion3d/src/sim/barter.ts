// Any faction trades one of its goods for another at one rate (data/storage.ts BARTER): a surplus becomes whatever
// runs short, instead of spilling over a full store.
import type { CommandTable } from '@wc3dev/core';
import type { FactionId, ResKey } from '../data/factions.ts';
import { FACTIONS } from '../data/factions.ts';
import { BARTER } from '../data/storage.ts';
import { IN, runGain } from '../meta/run-stats.ts';
import { HUMAN } from './faction.ts';
import { type G, wallet } from './game-state.ts';
import { why } from './reason.ts';
import { spaceFor, stockLimit } from './storage.ts';

export type BarterCmd = { t: 'barter'; from: ResKey; to: ResKey };

/** One lot: a fixed share of the store's room for `from`, and what it brings. */
export function barterLot(f: FactionId, from: ResKey): { give: number; gain: number } {
  const gain = Math.floor((stockLimit(f, from) * BARTER.lot) / BARTER.rate);
  return { give: gain * BARTER.rate, gain };
}

export function barterCheck(f: FactionId, from: ResKey, to: ResKey): string {
  const goods = FACTIONS[f].res;
  if (from === to || !goods.includes(from) || !goods.includes(to)) return why('noChoice');
  const { give, gain } = barterLot(f, from);
  if (wallet(f)[from] < give) return why('noRes');
  return spaceFor(f, to) < gain ? why('storeFull') : '';
}

function barterApply(f: FactionId, from: ResKey, to: ResKey): void {
  const { give, gain } = barterLot(f, from);
  const w = wallet(f);
  w[from] -= give;
  w[to] += gain;
  if (f === HUMAN) runGain(IN.sale, to === 'gold' ? gain : 0, to === 'wood' ? gain : 0);
}

export const BARTER_COMMAND: CommandTable<typeof G, BarterCmd & { f?: FactionId }> = {
  barter: {
    validate: (_w, c) => barterCheck(c.f ?? HUMAN, c.from, c.to) || null,
    apply: (_w, c) => barterApply(c.f ?? HUMAN, c.from, c.to),
  },
};
