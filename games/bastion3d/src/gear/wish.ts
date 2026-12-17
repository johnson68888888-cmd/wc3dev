// Hero wishes weight natural rolls. Boss rewards keep the three names and a private seed until claimed.
import { rng } from '@wc3dev/core';
import { type LegendKey, SIGNATURE } from '../data/legend.ts';
import { Q } from '../data/quality.ts';
import { G } from '../sim/game-state.ts';
import { why } from '../sim/reason.ts';
import { rollGear } from './gear.ts';
import { dropGear } from './loot.ts';

export interface WishOrder {
  key: LegendKey | null;
  offer?: number;
}
export interface Offer {
  id: number;
  keys: LegendKey[];
  seed: number;
  lv: number;
  x: number;
  z: number;
  wish: LegendKey | null;
}
function signatures(): readonly LegendKey[] {
  return SIGNATURE[G.hero.kind];
}

export function wishCheck({ key, offer }: WishOrder): string {
  if (!G.hero.summoned) return why('noHero');
  if (offer === undefined) return key === null || signatures().includes(key as LegendKey) ? '' : why('noChoice');
  const head = G.loot.offers[0];
  return head && head.id === offer && key && head.keys.includes(key) ? '' : why('noChoice');
}
export function wishApply({ key, offer }: WishOrder): void {
  if (offer === undefined) {
    G.loot.wish = key;
    return;
  }
  const row = G.loot.offers.shift();
  if (!row || !key) return;
  const g = rollGear(Q.orange, row.lv, rng(row.seed), key);
  const at = G.hero.slot < 0 ? row : G.hero;
  dropGear(g, at.x, at.z);
}
