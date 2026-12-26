// Soldier ranks and armor tech: kills promote a soldier and Barracks armor tech boosts HP / armor via a cached def.

import { STAT_CAP } from '../data/affixes.ts';
import { TROOP_LIMIT } from '../data/army-rules.ts';
import { unitDef } from '../data/def-shape.ts';
import { bodyScale, contactReach, type UnitBoost } from '../data/unit-boost.ts';
import { RANK_CRIT_MUL, RANKS, UDEF, type UnitDef } from '../data/units.ts';
import { techArmorAdd, techHpMul } from '../meta/tech-bonuses.ts';
import { E, EV } from '../sim/events.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import type { Soldier } from './units.ts';

/** Rank of a soldier with `kills` kills: 0 none, else the number of RANKS thresholds reached. */
export function rankOf(kills: number): number {
  let r = 0;
  while (r < RANKS.length && kills >= RANKS[r].kills) r++;
  return r;
}

const cache = new Map<UnitDef, UnitDef[]>();
let lastLevel = -1;
let lastBranch = -1;

/** Rank and armor tech alone, shared across armies. */
export function veteranDef(base: UnitDef, rank: number): UnitDef {
  const tech = G.tech.armor;
  if (rank === 0 && tech === 0) return base;
  // Armor refinement has no level cap. Keep only the current tech, never pack it into a fixed-width rank key.
  const branch = G.spec.armor ?? -1;
  if (tech !== lastLevel || branch !== lastBranch) {
    cache.clear();
    lastLevel = tech;
    lastBranch = branch;
  }
  let row = cache.get(base);
  if (!row) {
    row = [];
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
  d = unitDef({
    ...base,
    dmg: base.dmg * (1 + dmg),
    hp: Math.round(base.hp * (1 + hp) * techHpMul()),
    armor: (base.armor ?? 0) + techArmorAdd(),
    crit: (base.crit ?? 0) + crit,
  });
  if (rank > 0) d.critMul = base.critMul ?? RANK_CRIT_MUL;
  row[rank] = d;
  return d;
}

// One variant per veteran row. Replacing a boost, starting over and loading a save all change object identity.
const variants = new WeakMap<UnitDef, { source: UnitBoost; rows: UnitDef[] }>();

/** Build from the original row each time so a promotion or a swap never compounds an earlier bonus. */
export function rankedDef(base: UnitDef, rank: number, faction: number = HUMAN, stacks = 0): UnitDef {
  const d = veteranDef(base, rank);
  const source = faction === HUMAN ? G.unitBoosts[base.key] : undefined;
  if (!source) return d;
  let cached = variants.get(d);
  if (cached?.source !== source) {
    cached = { source, rows: [] };
    variants.set(d, cached);
  }
  const n = Math.min(stacks, source.growthLimit ?? 0);
  cached.rows[n] ??= boostedDef(d, source, n);
  return cached.rows[n];
}

function boostedDef(d: UnitDef, source: UnitBoost, n: number): UnitDef {
  const b = n
    ? {
        ...source,
        dmg: (source.dmg ?? 0) + n * (source.growthDmg ?? 0),
        size: Math.min(TROOP_LIMIT.size, (source.size ?? 0) + n * (source.growthSize ?? 0)),
      }
    : source;
  const result = unitDef({
    ...d,
    boost: b,
    hp: boostedHp(d, b),
    armor: (d.armor ?? 0) + (b.armor ?? 0),
    dmg: (d.dmg + (b.flatDmg ?? 0)) * (1 + (b.dmg ?? 0)),
    crit: Math.min(STAT_CAP.crit, (d.crit ?? 0) + (b.crit ?? 0)),
    critMul: b.critMul ? (d.critMul ?? RANK_CRIT_MUL) + b.critMul : d.critMul,
    rate: d.rate / (1 + (b.haste ?? 0)),
    spd: d.spd * (1 + (b.spd ?? 0)),
  });
  result.sc *= bodyScale(result);
  result.range = contactReach(result, d.range);
  return result;
}

/** Apply the kind bonus to the already rounded, ranked health pool. */
export const boostedHp = (d: UnitDef, b?: UnitBoost): number =>
  Math.round((d.hp + (b?.flatHp ?? 0)) * (1 + (b?.hp ?? 0)));

/** Gives a soldier the def its kills earn (hero / summon: none, heroes level and summons scale by skill level). Health
 *  stays as is: for a soldier restored from a save or a garrison, whose hp already counts its rank. */
export function rankSync(s: Soldier): void {
  if (!s.def.hero && !s.def.summon) s.def = rankedDef(UDEF[s.def.key], rankOf(s.kills), s.f, s.battle?.stacks);
}

/** After a kill: a soldier that just reached a new rank gets its def, the health it adds, and a `promoted` event. */
export function rankPromote(s: Soldier): void {
  if (s.def.hero || s.def.summon) return;
  const r = rankOf(s.kills);
  const d = rankedDef(UDEF[s.def.key], r, s.f, s.battle?.stacks);
  if (d === s.def) return;
  s.hp += d.hp - s.def.hp;
  s.def = d;
  if (r > 0) EV.emit(E.promoted, s.x, 0, s.z, r, s.id);
}
