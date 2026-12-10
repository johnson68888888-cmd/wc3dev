// Soldier ranks: kills promote a soldier, whose def is then a cached copy of its kind's with the rank bonuses. No DOM.
import { unitDef } from './data/def-shape.ts';
import { RANK_CRIT_MUL, RANKS, UDEF, type UnitDef } from './data/units.ts';
import { E, EV } from './events.ts';
import type { Soldier } from './units.ts';

/** Rank of a soldier with `kills` kills: 0 none, else the number of RANKS thresholds reached. */
export function rankOf(kills: number): number {
  let r = 0;
  while (r < RANKS.length && kills >= RANKS[r].kills) r++;
  return r;
}

const cache = new Map<UnitDef, UnitDef[]>();

/** `base` with the bonuses of ranks 1..rank (the same object each call; rank 0 is `base`). */
export function rankedDef(base: UnitDef, rank: number): UnitDef {
  if (rank === 0) return base;
  let row = cache.get(base);
  if (!row) {
    row = [base];
    cache.set(base, row);
  }
  let d = row[rank];
  if (d) return d;
  let dmg = 0;
  let hp = 0;
  let crit = 0;
  for (let k = 0; k < rank; k++) {
    dmg += RANKS[k].dmg;
    hp += RANKS[k].hp;
    crit += RANKS[k].crit;
  }
  d = unitDef({ ...base, dmg: base.dmg * (1 + dmg), hp: base.hp * (1 + hp), crit: (base.crit ?? 0) + crit });
  d.critMul = base.critMul ?? RANK_CRIT_MUL;
  row[rank] = d;
  return d;
}

/** Gives a soldier the def its kills earn (hero: none, it levels instead). Health stays as is: for a soldier restored
 *  from a save or a garrison, whose hp already counts its rank. */
export function rankSync(s: Soldier): void {
  if (!s.def.hero) s.def = rankedDef(UDEF[s.def.key], rankOf(s.kills));
}

/** After a kill: a soldier that just reached a new rank gets its def, the health it adds, and a `promoted` event. */
export function rankPromote(s: Soldier): void {
  if (s.def.hero) return;
  const d = rankedDef(UDEF[s.def.key], rankOf(s.kills));
  if (d === s.def) return;
  s.hp += d.hp - s.def.hp;
  s.def = d;
  EV.emit(E.promoted, s.x, 0, s.z, rankOf(s.kills), s.id);
}
