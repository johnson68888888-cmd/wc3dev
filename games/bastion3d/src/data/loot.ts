// Drop rules: who drops gear, how often, how good, item levels, pity, pickup. Balance changes go here.
import { Q } from './quality.ts';

/** chance per kill, n items, item level bonus over the night, odds per quality (QUALITY order, any scale);
 *  boss: the orange gate does not apply; pity: counts toward the purple pity (LOOT.pityAfter). */
export interface LootSource {
  chance: number;
  n: number;
  bonus: number;
  odds: readonly [number, number, number, number, number];
  boss?: boolean;
  pity?: boolean;
}
const SOURCE_TABLE = {
  walker: { chance: 0.003, n: 1, bonus: 0, odds: [70, 25, 5, 0, 0] },
  fat: { chance: 0.03, n: 1, bonus: 0, odds: [50, 35, 13, 2, 0] },
  camp: { chance: 0.12, n: 1, bonus: 1, odds: [40, 40, 17, 3, 0] },
  chief: { chance: 1, n: 1, bonus: 2, odds: [0, 55, 33, 10, 2], pity: true },
  elite: { chance: 1, n: 1, bonus: 1, odds: [0, 0, 75, 22, 3], pity: true },
  midBoss: { chance: 1, n: 2, bonus: 2, odds: [0, 0, 40, 50, 10], boss: true },
  king: { chance: 1, n: 3, bonus: 3, odds: [0, 0, 0, 60, 40], boss: true },
} as const satisfies Record<string, LootSource>;
export type LootSourceKey = keyof typeof SOURCE_TABLE;
export const LOOT_SRC: Readonly<Record<LootSourceKey, LootSource>> = SOURCE_TABLE;
/** Drop source of each zombie type, by ZTYPE index (walker, runner, fat, boss). */
export const ZOMBIE_LOOT = ['walker', 'walker', 'fat', 'king'] as const satisfies readonly LootSourceKey[];
/** Drop source by Z.rank (data/zombies.ts ZRANK: none, elite, champion, camp leader, shade,
 *  bloat, ram); none: by camp or type. */
export const RANK_LOOT = [
  null,
  'elite',
  'midBoss',
  'chief',
  null,
  null,
  null,
] as const satisfies readonly (LootSourceKey | null)[];

export const LOOT = {
  /** item level = the night (waves started, at least 1) + the source's bonus, clamped */
  lvMin: 1,
  lvMax: 10,
  /** orange drops only from this item level (bosses excepted); below it they drop purple */
  orangeFrom: 6,
  /** after pityAfter pity-source drops in a row below purple, the next one is purple at least */
  pityAfter: 4,
  /** a mid boss from night orangeNight on, with no orange seen yet this game, has its orange odds × orangeBoost */
  orangeNight: 6,
  orangeBoost: 2,
  /** the boss's last item is at least this quality */
  kingFloor: Q.orange,
  /** pickup: the living hero takes an item within pickR m when a slot is free */
  pickR: 1.4,
  /** most items on the ground (≤ LOOT_VIEW.max, so all are drawn); a new drop over it evicts the oldest lowest-quality
   *  one that is not a hero put-down (no event) */
  dropCap: 64,
  /** an item left this many s flies to the living hero (lands flyR m from it) */
  flyAfter: 60,
  flyR: 0.8,
  /** drops of one kill scatter within scatter m */
  scatter: 1.2,
  /** selling gear: QUALITY sell × (lvBase + lvStep × item level) */
  sellLvBase: 0.4,
  sellLvStep: 0.06,
} as const;
