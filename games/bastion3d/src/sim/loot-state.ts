// Ground loot and unresolved hero rewards are reset together at game start.
import type { LegendKey } from '../data/legend.ts';
import type { Offer } from '../gear/wish.ts';
import type { Drop } from './game-state.ts';

/** loot.ts: drops on the ground, next id, purple pity, orange seen; `auto`: the auto-salvage choice (reclaim.ts) */
export interface GearOptions {
  radius: number;
  cap: number;
  reserve: number;
  priority: number;
}
interface LootState {
  wish: LegendKey | null;
  offers: Offer[];
  drops: Drop[];
  next: number;
  dry: number;
  orange: boolean;
  auto: number;
  options: GearOptions;
}
export const freshLoot = (): LootState => ({
  wish: null,
  offers: [],
  drops: [],
  next: 1,
  dry: 0,
  orange: false,
  auto: -1,
  options: { radius: 0, cap: 0, reserve: 10, priority: 0 },
});
