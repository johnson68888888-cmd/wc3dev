// Gear instances (data/affixes.ts, data/quality.ts): rolling a dropped item, its stats, its name and price. No DOM.
import type { Rng } from '@wc3dev/core';
import { AFFIX, AFFIX_ROLL, type AffixKey, GEAR, GEAR_KEYS, type GearKey, KIND_POOL } from './data/affixes.ts';
import { LEGEND, LEGEND_KEYS, type LegendKey } from './data/legend.ts';
import { LOOT } from './data/loot.ts';
import { Q, QUALITY } from './data/quality.ts';

/** A rolled affix: its key and value (rate: fraction off the seconds per shot). */
interface Affix {
  k: AffixKey;
  v: number;
}
/** A dropped item: base, quality (QUALITY index), item level, affixes (the main one first), an orange item's legend.
 *  Plain data (saved). */
export interface Gear {
  base: GearKey;
  q: number;
  lv: number;
  aff: Affix[];
  leg?: LegendKey;
}

/** The rolled value of affix k on an item of level lv and quality q; `roll` in [0, 1) picks within the spread. */
export function affixValue(k: AffixKey, lv: number, q: number, roll: number): number {
  const a = AFFIX[k];
  const r = AFFIX_ROLL;
  const v = a.base * (r.lvBase + r.lvStep * lv) * QUALITY[q].mult * (1 + r.spread * (2 * roll - 1));
  return Math.max(a.step, Math.round(v / a.step) * a.step);
}

function pick<T>(list: readonly T[], r: Rng): T {
  return list[Math.floor(r() * list.length)] as T;
}

/** Rolls an item of quality q and level lv from stream r: a base (an orange item: a legend and its base), its main
 *  affix, then distinct random ones. */
export function rollGear(q: number, lv: number, r: Rng): Gear {
  const leg = q === Q.orange ? pick(LEGEND_KEYS, r) : undefined;
  const base = leg ? LEGEND[leg].base : pick(GEAR_KEYS, r);
  const g = GEAR[base];
  const main = pick(g.main, r);
  const aff: Affix[] = [{ k: main, v: affixValue(main, lv, q, r()) }];
  const pool: AffixKey[] = KIND_POOL[g.kind].filter((k) => k !== main);
  for (let n = QUALITY[q].affixes; n > 0 && pool.length > 0; n--) {
    const k = pool.splice(Math.floor(r() * pool.length), 1)[0] as AffixKey;
    aff.push({ k, v: affixValue(k, lv, q, r()) });
  }
  return leg ? { base, q, lv, aff, leg } : { base, q, lv, aff };
}

/** Stat bonus of a carried item, in data/items.ts terms (rate multiplies seconds per shot). */
export interface GearStats {
  hp: number;
  dmg: number;
  range: number;
  spd: number;
  rate: number;
  armor: number;
  crit: number;
  critMul: number;
  evade: number;
}

/** g's affixes as one stat bonus. */
export function gearStats(g: Gear): GearStats {
  const b: GearStats = { hp: 0, dmg: 0, range: 0, spd: 0, rate: 1, armor: 0, crit: 0, critMul: 0, evade: 0 };
  for (const a of g.aff) {
    if (a.k === 'rate') b.rate *= 1 - a.v;
    else b[a.k] += a.v;
  }
  return b;
}

export const isWeapon = (g: Gear): boolean => GEAR[g.base].kind === 'weapon';

/** Gold for selling g at a shop. */
export function gearSell(g: Gear): number {
  return Math.round(QUALITY[g.q].sell * (LOOT.sellLvBase + LOOT.sellLvStep * g.lv));
}

/** Shown name: quality and base (a legend: its name), item level. */
export function gearName(g: Gear): string {
  const name = g.leg ? LEGEND[g.leg].name : `${QUALITY[g.q].grade}${GEAR[g.base].name}`;
  return `${name}（${g.lv} 级）`;
}
