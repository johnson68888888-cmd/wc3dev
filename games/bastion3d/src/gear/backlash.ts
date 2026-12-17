// Only equipped items count. An individual cleanse leaves other penalties in place.
import { BLOOD } from '../data/forge.ts';
import { HERO } from '../data/hero.ts';
import { G } from '../sim/game-state.ts';
export function backlash(key: 'wither' | 'wound'): number {
  let factor = 1;
  for (let i = 0; i < HERO.slots; i++) {
    const it = G.hero.items[i];
    if (it && typeof it === 'object' && it.blood === key) factor *= BLOOD[key];
  }
  return factor;
}
