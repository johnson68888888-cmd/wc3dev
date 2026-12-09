// Tree regrowth rules (tree-regrow.ts): a felled pine leaves a stump, then a sapling, then a tree again.

/** Seconds from felling to a sapling (`stump`, drawn uniformly between the two) and from sapling to full tree
 *  (`grow`); × `snow` in the snow biome, × `burnt` for a tree that burnt down. A cell blocked or occupied when a stage
 *  is due waits `retry` s; units count within `clear` m of the cell centre. The sapling is drawn from `sapling` × full
 *  size, growing to full over its `grow` stage. */
export const REGROW = {
  stump: [240, 420],
  grow: [90, 150],
  snow: 2,
  burnt: 2,
  retry: 20,
  clear: 1,
  sapling: 0.2,
} as const;
