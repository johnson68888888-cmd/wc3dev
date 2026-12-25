// Drop rules: who drops gear, how often, how good, item levels, pity, pickup. Balance changes go here.

import { t } from '../i18n/t.ts';
import type { MatCost } from './forge.ts';
import { Q } from './quality.ts';

/** chance per kill, n items, item level bonus over the night, odds per quality (QUALITY order, any scale; white
 *  never drops); boss: the orange gate does not apply; pity: counts toward the purple pity (LOOT.pityAfter);
 *  extra: materials into stock on each kill; miss: materials into stock when the chance misses. */
export interface LootSource {
  chance: number;
  n: number;
  bonus: number;
  odds: readonly [number, number, number, number, number];
  boss?: boolean;
  pity?: boolean;
  extra?: MatCost;
  gems?: number;
  gemChance?: number;
  miss?: MatCost;
}
const SOURCE_TABLE = {
  walker: { chance: 0.0015, n: 1, bonus: 0, odds: [0, 70, 28, 2, 0] },
  fat: { chance: 0.015, n: 1, bonus: 0, odds: [0, 45, 45, 10, 0] },
  camp: { chance: 0.18, n: 1, bonus: 1, odds: [0, 20, 55, 22, 3], extra: { scrap: 2 }, gemChance: 0.05 },
  chief: { chance: 1, n: 1, bonus: 2, odds: [0, 0, 30, 55, 15], pity: true, extra: { dust: 1 }, gemChance: 0.25 },
  elite: { chance: 0.25, n: 1, bonus: 1, odds: [0, 0, 50, 45, 5], miss: { scrap: 2 } },
  midBoss: { chance: 1, n: 1, bonus: 2, odds: [0, 0, 0, 60, 40], boss: true, extra: { essence: 1 }, gems: 1 },
  king: { chance: 1, n: 2, bonus: 3, odds: [0, 0, 0, 40, 60], boss: true, extra: { essence: 2 }, gems: 2 },
} as const satisfies Record<string, LootSource>;
export type LootSourceKey = keyof typeof SOURCE_TABLE;
export const LOOT_SRC: Readonly<Record<LootSourceKey, LootSource>> = SOURCE_TABLE;
/** Drop source of each zombie type, by ZTYPE index (walker, runner, fat, boss). */
export const ZOMBIE_LOOT = ['walker', 'walker', 'fat', 'king'] as const satisfies readonly LootSourceKey[];
/** Drop source by Z.rank (data/zombies.ts ZRANK: none, elite, champion, camp leader, bloat, ram, … field
 *  bosses); none: by camp or type. */
export const RANK_LOOT = [
  null,
  'elite',
  'midBoss',
  'chief',
  null,
  null,
  'midBoss',
  null,
  null,
  null,
  'midBoss',
  'camp',
  'chief',
  'chief',
  'chief',
  'midBoss',
  'chief',
  'camp',
  'camp',
  'chief',
  'midBoss',
  'chief',
  'camp',
  'camp',
  'chief',
  'chief',
  // the sky forge, U01 to U08, and its emperor in either form
  'chief',
  'camp',
  'camp',
  'camp',
  'chief',
  'chief',
  'midBoss',
  'midBoss',
  'king',
  'king',
  // the calamities in any form; those who serve them carry nothing
  'king',
  'king',
  'king',
  'king',
  'king',
  'king',
  'king',
  null,
  null,
  null,
  null,
  // the arcane court: six ranks, five archmages, its master in any form
  'camp',
  'camp',
  'camp',
  'camp',
  'camp',
  'camp',
  'chief',
  'chief',
  'chief',
  'chief',
  'chief',
  'king',
  'king',
  'king',
] as const satisfies readonly (LootSourceKey | null)[];

export const LOOT = {
  /** item level = the night (waves started, at least 1) + the source's bonus, clamped */
  lvMin: 1,
  lvMax: 10,
  /** orange drops only from this item level (bosses excepted); below it they drop purple */
  orangeFrom: 2,
  /** after pityAfter pity-source drops in a row below purple, the next one is purple at least */
  pityAfter: 2,
  /** a mid boss from night orangeNight on, with no orange seen yet this game, has its orange odds × orangeBoost */
  orangeNight: 3,
  orangeBoost: 2,
  /** the boss's last item is at least this quality */
  kingFloor: Q.orange,
  /** manual pickup: hero takes an ordered drop once within pickR m */
  pickR: 2,
  /** most items on the ground (≤ LOOT_VIEW.max, so all are drawn); a new drop over it evicts the oldest lowest-quality
   *  one that is not a hero put-down of the last lockT s, salvaged at the forge's full yield (reclaim.ts) */
  dropCap: 64,
  lockT: 60,
  /** Pickup salvage quality ceiling. */
  autoMax: Q.blue,
  /** dawn reclaim: by day, with at least reclaimMin drops of quality ≤ reclaimQ on the ground (put-downs of the last
   *  lockT s and the gear auto-salvage spares left out), one button salvages them all */
  reclaimQ: Q.blue,
  reclaimMin: 8,
  /** area pickup: the hero takes every drop within areaR m of at least the shown quality, best first, while it fits */
  areaR: 6,
  /** drops of one kill scatter within scatter m */
  scatter: 1.2,
  /** selling gear: QUALITY sell × (lvBase + lvStep × item level) */
  sellLvBase: 0.4,
  sellLvStep: 0.06,
} as const;

// Legacy optional rolls consume one or two draws. Preserve the seeded stream for subsequent drops.
export const LOOT_STREAM = { double: 0.08, extra: 0.15 } as const;

export const GEAR_AUTO = {
  radii: [2, 4, 6],
  caps: [4, 7, 10],
  reserves: [0, 10, 20, 40],
  priorities: [t`武器优先`, t`防具优先`, t`低级优先`],
  period: 0.5,
} as const;
