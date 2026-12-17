// Dawn shortcuts only consume spare low-grade gear. Recommend the position with most affordable effective levels.

import { UPGRADE } from '../data/forge.ts';
import { BAG0, POT0 } from '../data/hero.ts';
import { Q } from '../data/quality.ts';
import { bagSalvageSlots, gearAt, upCheck } from '../gear/forge.ts';
import { slotLevel } from '../gear/upgrade.ts';
import { G } from '../sim/game-state.ts';
import { gearGain } from '../units/power.ts';

export function spares(): number[] {
  return bagSalvageSlots(Q.blue).filter((i) => {
    const g = gearAt(i);
    return !!g && !g.blood && !g.holes?.some(Boolean) && gearGain(g) <= 0;
  });
}
export function betterCount(): number {
  let n = 0;
  for (let i = BAG0; i < POT0; i++) {
    const g = gearAt(i);
    if (g && gearGain(g) > 0) n++;
  }
  return n;
}
export function advice(): number {
  let best = -1;
  let steps = 0;
  for (let i = 0; i < BAG0; i++) {
    const g = gearAt(i);
    if (!g || upCheck(i)) continue;
    const lv = slotLevel(g);
    let n = lv;
    let iron = G.mats.scrap;
    while (n < UPGRADE.caps[g.q] && iron >= UPGRADE.cost[n].scrap) iron -= UPGRADE.cost[n++].scrap;
    if (n - lv > steps) {
      steps = n - lv;
      best = i;
    }
  }
  return best;
}
