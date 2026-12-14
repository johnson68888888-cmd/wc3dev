// Lit buildings and targetability: a finished building with a brazier or burning counts as lit (keeps night sight,
// warmth, camp healing and night aim). Every living zombie is directly targetable.

import { BLD_RULES } from '../data/building-rules.ts';
import { Z, ZSTATE } from '../zombies/zombies.ts';
import type { Building } from './buildings.ts';

/** Zombie row i is not dying and can be targeted. */
export const targetable = (i: number): boolean => Z.state[i] !== ZSTATE.dying;

/** Building b is finished and lit: it carries a brazier (`light`) or burns (hp below BLD_RULES.ignite). Fire keeps its
 *  sight at night (vision.ts) and provides warmth / night aim. */
export const bLit = (b: Building): boolean => b.done && (b.def.light === true || b.hp < b.mhp * BLD_RULES.ignite);
