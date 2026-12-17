// Three chips become a whole jewel. Three whole jewels become a perfect one, with no further carry.
import { COMBINE, JEWELS } from '../data/forge.ts';
import { G } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';

export function grantJewel(color = Math.floor(SR.loot() * JEWELS.length), count = 1): void {
  const row = JEWELS[color];
  G.mats[row[0]] += count;
  for (let i = 0; i < row.length - 1; i++) {
    const k = row[i];
    G.mats[row[i + 1]] += Math.floor(G.mats[k] / COMBINE);
    G.mats[k] %= COMBINE;
  }
}
