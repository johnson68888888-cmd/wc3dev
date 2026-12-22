// Soldier ranks and armor tech: kills promote a soldier and Barracks armor tech boosts HP / armor via a cached def.
import { unitDef } from '../data/def-shape.ts';
import { RANK_CRIT_MUL, RANKS, UDEF, type UnitDef } from '../data/units.ts';
import { techArmorAdd, techHpMul } from '../meta/tech-bonuses.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import type { Soldier } from './units.ts';

/** Rank of a soldier with `kills` kills: 0 none, else the number of RANKS thresholds reached. */
export function rankOf(kills: number): number {
  let r = 0;
  while (r < RANKS.length && kills >= RANKS[r].kills) r++;
  return r;
}

const cache = new Map<UnitDef, UnitDef[]>();

/** `base` with rank and armor tech bonuses (cached by rank and tech level; rank 0 + tech 0 is `base`). */
export function rankedDef(base: UnitDef, rank: number): UnitDef {
  const tech = G.tech.armor;
  if (rank === 0 && tech === 0) return base;
  const idx = (rank << 4) | (((G.spec.armor ?? -1) + 1) << 2) | tech;
  let row = cache.get(base);
  if (!row) {
    row = [];
    cache.set(base, row);
  }
  let d = row[idx];
  if (d) return d;
  let dmg = 0;
  let hp = 0;
  let crit = 0;
  for (let k = 0; k < rank; k++) {
    dmg += RANKS[k].dmg;
    hp += RANKS[k].hp;
    crit += RANKS[k].crit;
  }
  d = unitDef({
    ...base,
    dmg: base.dmg * (1 + dmg),
    hp: Math.round(base.hp * (1 + hp) * techHpMul()),
    armor: (base.armor ?? 0) + techArmorAdd(),
    crit: (base.crit ?? 0) + crit,
  });
  if (rank > 0) d.critMul = base.critMul ?? RANK_CRIT_MUL;
  row[idx] = d;
  return d;
}

/** Gives a soldier the def its kills earn (hero / summon: none, heroes level and summons scale by skill level). Health
 *  stays as is: for a soldier restored from a save or a garrison, whose hp already counts its rank. */
export function rankSync(s: Soldier): void {
  if (!s.def.hero && !s.def.summon && !s.def.guest) s.def = rankedDef(UDEF[s.def.key], rankOf(s.kills));
}

/** After a kill: a soldier that just reached a new rank gets its def, the health it adds, and a `promoted` event. */
export function rankPromote(s: Soldier): void {
  if (s.def.hero || s.def.summon || s.def.guest) return;
  const r = rankOf(s.kills);
  const d = rankedDef(UDEF[s.def.key], r);
  if (d === s.def) return;
  s.hp += d.hp - s.def.hp;
  s.def = d;
  if (r > 0) EV.emit(E.promoted, s.x, 0, s.z, r, s.id);
}
