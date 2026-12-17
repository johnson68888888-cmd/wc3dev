// The six equipped positions are permanent for each hero kind. Previewing a spare uses the same slot.
import { AFFIX, AFFIX_ROLL, AFFIX_TIERS, slotOf } from '../data/affixes.ts';
import { UPGRADE } from '../data/forge.ts';
import { G } from '../sim/game-state.ts';
import { affixValue } from './affix-roll.ts';
import type { Affix, Gear } from './gear.ts';

export function track(): number[] {
  return G.hero.upgrades[G.hero.kind];
}
export function slotLevel(g: Gear): number {
  return track()[slotOf(g.base)];
}
export function effective(g: Gear, level = slotLevel(g)): number {
  return Math.min(level, UPGRADE.caps[g.q]);
}
export function gemFactor(g: Gear): number {
  return effective(g) >= UPGRADE.tiers[2] ? 1 + UPGRADE.gem : 1;
}
export function finalTier(g: Gear, a: Pick<Affix, 't'>, level = slotLevel(g)): number | undefined {
  return a.t && effective(g, level) >= UPGRADE.max ? Math.max(1, a.t - 1) : a.t;
}
/** Only the best weapon roll converts flat cleave to a fraction of the landed blow. */
export function scalesWithBlow(g: Gear, a: Affix, level = slotLevel(g)): boolean {
  return a.k === 'splash' && slotOf(g.base) === 0 && finalTier(g, a, level) === 1;
}
export function hasPowerSplash(): boolean {
  const g = G.hero.items[0];
  if (!g || typeof g === 'string') return false;
  for (let i = 0; i < g.aff.length; i++) if (scalesWithBlow(g, g.aff[i])) return true;
  return false;
}
export function tierValue(g: Gear, a: Affix, level: number): number {
  const t = finalTier(g, a, level);
  if (!a.t || !t || a.t === t) return a.v;
  const tier = AFFIX_TIERS[a.t - 1];
  const base = AFFIX[a.k].base * (AFFIX_ROLL.lvBase + AFFIX_ROLL.lvStep * g.lv);
  const roll = Math.max(0, Math.min(1, (a.v / base - tier.lo) / (tier.hi - tier.lo)));
  return Math.max(a.v, affixValue(a.k, g.lv, t, roll));
}
