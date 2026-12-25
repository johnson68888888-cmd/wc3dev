// What winning a neutral domain brings for the rest of the match: every pack and guard of it put down once, every
// landmark of it held (treasures opened) at the same moment. A mere march (data/domains.ts) brings half.
import { t } from '../i18n/t.ts';
import type { DomainId } from './domains.ts';
import type { LootSourceKey } from './loot.ts';

/** Full strength of each: share added to our troops' attacks; health per second of our troops; share taken off their
 *  wounds; share added to our buildings' shots; share taken off the hero's cooldowns. */
export const DOMAIN_BOON = { canyon: 0.08, grove: 3, court: 0.08, sky: 0.12, arcane: 0.1 } as const satisfies Record<
  DomainId,
  number
>;
/** Share of all that a march brings. */
export const MARCH_SHARE = 0.5;
/** Paid at once when it is won, by a whole domain and by a march. */
export const DOMAIN_PRIZE: Readonly<Record<'whole' | 'march', { gold: number; loot: LootSourceKey; rolls: number }>> = {
  whole: { gold: 600, loot: 'midBoss', rolls: 2 },
  march: { gold: 250, loot: 'chief', rolls: 1 },
};
const pct = (v: number): number => Math.round(v * 100);
/** The lasting part in words, at `share` of its strength. */
export function boonText(id: DomainId, share: number): string {
  const v = DOMAIN_BOON[id] * share;
  if (id === 'canyon') return t`全军攻击伤害 +${pct(v)}%`;
  if (id === 'grove') return t`全军每秒额外恢复 ${v} 点生命`;
  if (id === 'court') return t`全军受到的伤害 -${pct(v)}%`;
  if (id === 'sky') return t`防御建筑伤害 +${pct(v)}%`;
  return t`英雄技能冷却再缩短 ${pct(v)}%`;
}
