// Hero artifacts: crafted at an altar instead of dropped, tied to the hero's skills. Balance changes go here.
import { Q } from './quality.ts';

/** 晨星之弓: crafted by a hero of level `heroLv` within `altarR` m of an altar for `essence` legend essence and `gold`.
 *  Pierce becomes chain lightning: it strikes the first zombie on its line, then jumps `jumps` times to the nearest
 *  new zombie within r m, each hit dealing `dmg` × the pierce damage; dawn stuns `stun` s longer. */
export const MORNINGSTAR = {
  name: '晨星之弓',
  /** its codex entry (codex.ts) */
  codexId: 'art',
  base: 'bow',
  q: Q.purple,
  heroLv: 6,
  altarR: 4,
  essence: 1,
  gold: 300,
  jumps: 6,
  r: 8,
  dmg: 1,
  stun: 1,
} as const;
