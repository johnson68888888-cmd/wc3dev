// Three chips become a whole jewel. Three whole jewels become a perfect one, with no further carry.
import { GEAR } from '../data/affixes.ts';
import { COMBINE, JEWELS } from '../data/forge.ts';
import { Q } from '../data/quality.ts';
import { G } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import type { Gear } from './gear.ts';

export function socketCount(g: Gear): number {
  const slot = GEAR[g.base].slot;
  const large = slot === 'weapon' || slot === 'armor';
  return g.q === Q.orange ? (large ? 2 : 1) : g.q === Q.purple && large ? 1 : 0;
}
export function grantJewel(color = Math.floor(SR.loot() * JEWELS.length), count = 1): void {
  const row = JEWELS[color];
  G.mats[row[0]] += count;
  for (let i = 0; i < row.length - 1; i++) {
    const k = row[i];
    G.mats[row[i + 1]] += Math.floor(G.mats[k] / COMBINE);
    G.mats[k] %= COMBINE;
  }
}
