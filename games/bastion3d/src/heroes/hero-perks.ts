// Pure zero-alloc talent perk lookup for hot combat and skill paths (leaf module: no circular sim deps).
import type { TalentDef, TalentPerk } from '../data/talents.ts';
import { G, heroKindDef } from '../sim/game-state.ts';

/** True when the active hero has picked a talent granting `perk`. Allocates nothing. */
export function hasPerk(perk: TalentPerk): boolean {
  const tiers = heroKindDef().talents;
  const picks = G.hero.talents;
  for (let t = 0; t < tiers.length; t++) {
    const p = picks[t];
    if (p >= 0 && (tiers[t].picks[p] as TalentDef).perk === perk) return true;
  }
  return false;
}
