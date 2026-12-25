// A deterministic roll per eligible wave fatty, with no extra per-step scan or RNG stream.

import { BREAKER as B } from '../data/breaker.ts';
import { SPECIAL_STATS } from '../data/foe-stats.ts';
import { ZRANK, ZTYPE } from '../data/zombies.ts';
import { zOutfit } from './zombie-power.ts';
import { Z, ZSTATE } from './zombies.ts';
export function tryBreaker(i: number, wave: number): boolean {
  if (
    Z.type[i] !== ZTYPE.fat ||
    wave < B.from ||
    Z.rank[i] ||
    (Math.imul(Z.id[i], 0x9e3779b1) >>> 0) / 4294967296 >= B.share
  )
    return false;
  let live = 0;
  let breakers = 0;
  for (let j = 0; j < Z.n; j++) {
    if (Z.state[j] === ZSTATE.dying) continue;
    live++;
    if (Z.rank[j] === ZRANK.breaker) breakers++;
  }
  if (breakers >= B.max || (breakers + 1) * B.per > live) return false;
  Z.rank[i] = ZRANK.breaker;
  zOutfit(i, SPECIAL_STATS.breaker.hp, 1, false);
  return true;
}
