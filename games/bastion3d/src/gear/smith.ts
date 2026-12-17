// A chip selects the guaranteed attribute and biases the secondary affixes on a blue item.
import { type AffixKey, GEAR, type GearKey } from '../data/affixes.ts';
import { BIAS, BLUEPRINTS, JEWELS, type Plan } from '../data/forge.ts';
import { BAG0, POT0 } from '../data/hero.ts';
import { LOOT } from '../data/loot.ts';
import { Q, QUALITY } from '../data/quality.ts';
import { G } from '../sim/game-state.ts';
import { why } from '../sim/reason.ts';
import { SR } from '../sim/sim-rng.ts';
import { affixValue, rollAffix, rollTier } from './affix-roll.ts';
import { forgeHere } from './forge.ts';
import type { Gear } from './gear.ts';
import { affixPool, heroBase } from './pools.ts';

export interface SmithOrder {
  plan: Plan;
  color: number;
}
export function smithBase(p: Plan): GearKey {
  return p === 'shield' && G.hero.kind === 'watcher' ? 'quiver' : heroBase(p);
}
const space = (): number => G.hero.items.findIndex((x, i) => i >= BAG0 && i < POT0 && !x);
export function smithCheck({ plan, color }: SmithOrder): string {
  if (!Object.hasOwn(BLUEPRINTS, plan) || !Number.isInteger(color) || !JEWELS[color]) return why('noChoice');
  if (G.mats.scrap < BLUEPRINTS[plan] || !G.mats[JEWELS[color][0]]) return why('noMats');
  return forgeHere() || (space() < 0 ? why('bagFull') : '');
}
export function smithApply(c: SmithOrder): void {
  if (smithCheck(c)) return;
  const { plan, color } = c;
  const base = smithBase(plan);
  const lv = Math.min(G.hero.level, LOOT.lvMax);
  const bias = BIAS[color];
  const k = bias.main;
  const t = Math.min(3, rollTier(Q.blue, lv, SR.loot, 1));
  const g: Gear = { base, q: Q.blue, lv, aff: [{ k, t, v: affixValue(k, lv, t, SR.loot()) }] };
  const pool = affixPool(GEAR[base].slot).filter((a) => a !== k);
  for (let i = 0; i < QUALITY[g.q].affixes; i++) {
    const favored: readonly AffixKey[] = bias.favor;
    const list = pool.flatMap((a) => (favored.includes(a) ? [a, a, a] : [a]));
    const key = list[Math.floor(SR.loot() * list.length)];
    pool.splice(pool.indexOf(key), 1);
    g.aff.push(rollAffix(key, g.q, g.lv, SR.loot));
  }
  G.mats.scrap -= BLUEPRINTS[plan];
  G.mats[JEWELS[color][0]]--;
  G.hero.items[space()] = g;
}
