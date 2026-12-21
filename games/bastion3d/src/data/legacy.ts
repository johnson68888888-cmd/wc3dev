// Legacy across games: shards a game earns and the vault of kept gear (legacy.ts, legacy-gear.ts). Balance changes go
// here.

import { t } from '../i18n/t.ts';

export const LEGACY = {
  /** shards a game earns: per night survived, `perKills` shards per `kills` kills, for the boss, for a win */
  perNight: 10,
  kills: 100,
  perKills: 2,
  boss: 25,
  win: 50,
  /** vault slots; one item may be stored per game */
  vaultSlots: 3,
  /** a stored item drops to this item level and grows one level per night in play, back up to its own */
  vaultLv: 3,
  /** legacy rangers stand this many m behind the starting ones */
  rangerRow: 1.5,
} as const;

/** A legacy talent: what each level adds (`per`), its level cap and the shard cost of each next level. */
export interface TreeNode {
  name: string;
  branch: string;
  per: number;
  cost: readonly number[];
}
/** Legacy talents bought with shards, applied at the start of every game (unless the player starts a pure game).
 *  Permanent hero bonuses stay small: all of a kind together ≤ 10%. */
const TREE_TABLE = {
  gold: { name: t`起始金币`, branch: t`经济`, per: 50, cost: [30, 50, 80, 120, 160] },
  wood: { name: t`起始木材`, branch: t`经济`, per: 30, cost: [30, 50, 80, 120, 160] },
  heroHp: { name: t`英雄生命`, branch: t`英雄`, per: 0.02, cost: [40, 70, 110, 160, 200] },
  heroDmg: { name: t`英雄攻击`, branch: t`英雄`, per: 0.02, cost: [40, 70, 110, 160, 200] },
  rangers: { name: t`开局游侠`, branch: t`守城`, per: 1, cost: [60, 150] },
} as const satisfies Record<string, TreeNode>;
export type TreeKey = keyof typeof TREE_TABLE;
export const TREE: Readonly<Record<TreeKey, TreeNode>> = TREE_TABLE;
export const TREE_KEYS = Object.keys(TREE_TABLE) as TreeKey[];
/** Levels bought per talent. */
export type TreeLevels = Partial<Record<TreeKey, number>>;
