// Legacy talents in play (data/legacy.ts TREE): what each adds in this game, from the levels the start command brought.
import { TREE, type TreeKey } from '../data/legacy.ts';
import { G } from '../sim/game-state.ts';

/** What legacy talent k adds in this game: its levels × its per-level amount. */
export const treeBonus = (k: TreeKey): number => (G.tree[k] ?? 0) * TREE[k].per;
