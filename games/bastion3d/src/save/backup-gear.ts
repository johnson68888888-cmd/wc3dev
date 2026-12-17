// Strict check of a gear object read from a backup file (vault items): known keys and values only, else null.

import { AFFIX, AFFIX_TIERS, type AffixKey, GEAR_KEYS, type GearKey } from '../data/affixes.ts';
import { CURSE_KEYS, type CurseKey } from '../data/curses.ts';
import { JEWEL_KEYS } from '../data/forge.ts';
import { LEGEND_KEYS, type LegendKey } from '../data/legend.ts';
import { QUALITY } from '../data/quality.ts';
import { QUEST_KEYS, type QuestKey } from '../data/quests.ts';
import { SET_KEYS, type SetKey } from '../data/sets.ts';
import { SKILL_KEYS, type SkillKey } from '../data/skills.ts';
import type { Gear } from '../gear/gear.ts';
import { socketCount } from '../gear/jewels.ts';

const MAX_LV = 99;
const MAX_AFFIX = 12;
/** A plain object (not null, not an array). */
export const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
/** An integer within lo..hi. */
export const intIn = (v: unknown, lo: number, hi: number): v is number =>
  Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
const key = <T extends string>(keys: readonly T[], v: unknown): v is T => keys.includes(v as T);
const AFFIX_KEYS = Object.keys(AFFIX) as AffixKey[];

function affixes(v: unknown): Gear['aff'] | null {
  if (!Array.isArray(v) || v.length > MAX_AFFIX) return null;
  const out: Gear['aff'] = [];
  for (const a of v) {
    if (!affixOk(a)) return null;
    out.push(a.t === undefined ? { k: a.k, v: a.v } : { k: a.k, v: a.v, t: a.t });
  }
  return out;
}

/** One saved affix: a known key, a value in range and an optional tier. */
function affixOk(a: unknown): a is Gear['aff'][number] {
  if (!isObj(a) || Object.keys(a).length !== (a.t === undefined ? 2 : 3) || !key(AFFIX_KEYS, a.k)) return false;
  if (a.t !== undefined && !intIn(a.t, 1, AFFIX_TIERS.length)) return false;
  return typeof a.v === 'number' && Number.isFinite(a.v) && a.v >= 0 && a.v <= 1e6;
}

/** Validity of each optional field (a present one must pass). */
const OPTIONAL: Record<string, (v: unknown) => boolean> = {
  ink: (v) =>
    isObj(v) && Object.keys(v).length === 2 && intIn(v.index, 1, MAX_AFFIX) && affixes(v.choices)?.length === 3,
  leg: (v) => key<LegendKey>(LEGEND_KEYS, v),
  set: (v) => key<SetKey>(SET_KEYS, v),
  piece: (v) => intIn(v, 0, 2),
  heir: (v) => intIn(v, 1, MAX_LV),
  holes: (v) => Array.isArray(v) && v.length <= 2 && v.every((j) => j === null || key(JEWEL_KEYS, j)),
  curse: (v) => key<CurseKey>(CURSE_KEYS, v),
  ate: (v) => affixes(v) !== null,
  grow: (v) => intIn(v, 0, 1e6),
  lock: (v) => intIn(v, 0, MAX_AFFIX),
  quest: (v) => key<QuestKey>(QUEST_KEYS, v),
  qn: (v) => intIn(v, 0, 1e6),
  woke: (v) => typeof v === 'boolean',
  sk: (v) =>
    isObj(v) &&
    Object.keys(v).length === 3 &&
    key<SkillKey>(SKILL_KEYS, v.k) &&
    typeof v.v === 'number' &&
    Number.isFinite(v.v) &&
    intIn(v.t, 1, AFFIX_TIERS.length),
};

/** Copies the optional fields of `v` into g; false on an unknown field or an invalid value. */
function copyOptional(v: Record<string, unknown>, g: Gear): boolean {
  const extra = g as unknown as Record<string, unknown>;
  for (const [k, x] of Object.entries(v)) {
    if (k === 'base' || k === 'q' || k === 'lv' || k === 'aff') continue;
    if (!Object.hasOwn(OPTIONAL, k) || !OPTIONAL[k]?.(x)) return false;
    extra[k] = structuredClone(x);
  }
  return true;
}

/** `v` as a clean Gear, or null when it has an unknown field, an unknown key or an out-of-range value. */
export function parseGear(v: unknown): Gear | null {
  if (!isObj(v)) return null;
  const aff = affixes(v.aff);
  if (!aff || !key<GearKey>(GEAR_KEYS, v.base) || !intIn(v.q, 0, QUALITY.length - 1) || !intIn(v.lv, 1, MAX_LV))
    return null;
  const g: Gear = { base: v.base, q: v.q, lv: v.lv, aff };
  if (!copyOptional(v, g)) return null;
  if (g.holes && g.holes.length !== socketCount(g)) return null;
  if (g.ink) {
    const keys = g.ink.choices.map((a) => a.k);
    if (!aff[g.ink.index] || new Set(keys).size !== 3 || aff.some((a) => keys.includes(a.k))) return null;
  }
  return g;
}
