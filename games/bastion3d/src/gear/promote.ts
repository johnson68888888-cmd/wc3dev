// A normal promotion preserves the chosen base. An imprint consumes a second item only after confirmation.

import { GEAR } from '../data/affixes.ts';
import { PROMOTE } from '../data/forge.ts';
import { LEGEND, LEGEND_KEYS, LEGEND_POOL, type LegendKey } from '../data/legend.ts';
import { Q, QUALITY } from '../data/quality.ts';
import { heroRefresh } from '../heroes/hero.ts';
import { G } from '../sim/game-state.ts';
import { why } from '../sim/reason.ts';
import { SR } from '../sim/sim-rng.ts';
import { affixValue, bestTier, pickAffix, rollAffix } from './affix-roll.ts';
import { forgeCheck, gearAt } from './forge.ts';
import { type Gear, isGrowth } from './gear.ts';
import { emptyHoles, ensureHoles } from './gems.ts';
import { affixPool } from './pools.ts';
import { skillAffixValue, skillRoll } from './skill-gear.ts';

export interface Promotion {
  slot: number;
  legend?: LegendKey;
  sacrifice?: number;
  confirmed?: boolean;
}

export function candidates(g: Gear): LegendKey[] {
  const preferred: readonly LegendKey[] = LEGEND_POOL[G.hero.kind];
  return LEGEND_KEYS.filter((k) => GEAR[LEGEND[k].base].slot === GEAR[g.base].slot)
    .sort((a, b) => Number(preferred.includes(b)) - Number(preferred.includes(a)))
    .slice(0, 3);
}
export function canOffer(g: Gear): boolean {
  return !!g.leg && g.q === Q.orange && !g.art && !g.keep && !g.shop && !g.curse && !isGrowth(g) && !g.ink;
}
export function promoteCheck(c: Promotion): string {
  const g = gearAt(c.slot);
  const reason = forgeCheck(c.slot);
  if (reason || !g) return reason || why('noChoice');
  if (g.ink || g.art || g.set || isGrowth(g) || (g.q !== Q.blue && g.q !== Q.purple)) return why('noChoice');
  if (G.mats.essence < PROMOTE[g.q]) return why('noMats');
  return choice(g, c);
}
function choice(g: Gear, c: Promotion): string {
  if (g.q === Q.blue) return c.legend === undefined && c.sacrifice === undefined ? '' : why('noChoice');
  if (c.sacrifice === undefined) return c.legend && candidates(g).includes(c.legend) ? '' : why('noChoice');
  const other = gearAt(c.sacrifice);
  return c.confirmed === true && other && canOffer(other) && c.legend === other.leg ? '' : why('noChoice');
}

function lift(g: Gear): void {
  const tier = Math.max(QUALITY[g.q].tier, bestTier(g.lv));
  for (const a of g.aff) {
    if (a.t && a.t <= tier) continue;
    a.t = tier;
    a.v = Math.max(a.v, affixValue(a.k, g.lv, tier, SR.loot()));
  }
  if (g.sk && g.sk.t > tier) {
    g.sk.t = tier;
    g.sk.v = skillAffixValue(g.sk.k, tier, SR.loot());
  }
}
export function promoteApply(c: Promotion): void {
  const g = gearAt(c.slot);
  if (!g || promoteCheck(c)) return;
  G.mats.essence -= PROMOTE[g.q];
  g.q++;
  const pool = affixPool(GEAR[g.base].slot).filter((k) => !g.aff.some((a) => a.k === k));
  if (pool.length) g.aff.push(rollAffix(pickAffix(pool, SR.loot), g.q, g.lv, SR.loot));
  if (!g.sk) skillRoll(g, SR.loot);
  lift(g);
  ensureHoles(g);
  if (c.sacrifice !== undefined) {
    const other = gearAt(c.sacrifice);
    if (other) emptyHoles(other);
    G.hero.items[c.sacrifice] = null;
  }
  if (c.legend) g.leg = c.legend;
  heroRefresh();
}
