// Rolling affixes by tier (data/affixes.ts AFFIX_TIERS): a quality's worst tier to the best its item level allows,
// the main affix one better; the three attributes share one pool entry, weighted to the wearer's primary one. No DOM.
import type { Rng } from '@wc3dev/core';
import { AFFIX, AFFIX_ROLL, AFFIX_TIERS, type AffixKey, ATTR_ROLL } from '../data/affixes.ts';
import { QUALITY } from '../data/quality.ts';
import { HERO_ATTRS } from '../data/vitals.ts';
import { G } from '../sim/game-state.ts';
import type { Affix } from './gear.ts';

/** The rolled value of affix k of tier t (1 best) on an item of level lv; `roll` in [0, 1) picks within the tier. */
export function affixValue(k: AffixKey, lv: number, t: number, roll: number): number {
  const a = AFFIX[k];
  const T = AFFIX_TIERS[t - 1] ?? AFFIX_TIERS[AFFIX_TIERS.length - 1];
  const v = a.base * (AFFIX_ROLL.lvBase + AFFIX_ROLL.lvStep * lv) * (T.lo + (T.hi - T.lo) * roll);
  return Math.max(a.step, Math.round(v / a.step) * a.step);
}

/** The best tier item level lv allows (1 best). */
export const bestTier = (lv: number): number => AFFIX_TIERS.findIndex((T) => lv >= T.lv) + 1;

/** A tier for an affix of quality q at level lv: uniform between the quality's worst tier and the level's best;
 *  `better` tiers up (the main affix), never past the level's best. */
export function rollTier(q: number, lv: number, r: Rng, better = 0): number {
  const best = bestTier(lv);
  const worst = Math.max(best, QUALITY[q].tier);
  return Math.max(best, best + Math.floor(r() * (worst - best + 1)) - better);
}

/** An affix k of quality q at level lv, its tier rolled (main: one better). */
export function rollAffix(k: AffixKey, q: number, lv: number, r: Rng, main = false): Affix {
  const t = rollTier(q, lv, r, main ? 1 : 0);
  return { k, v: affixValue(k, lv, t, r()), t };
}

/** A pool entry's pick weight: the three attributes share one entry's weight, the wearer's primary one most. */
function poolWeight(k: AffixKey): number {
  if (k !== 'str' && k !== 'agi' && k !== 'int') return 1;
  return k === HERO_ATTRS[G.hero.kind].primary ? ATTR_ROLL.primary : ATTR_ROLL.other;
}

/** Takes one affix out of `pool` by poolWeight. */
export function pickAffix(pool: AffixKey[], r: Rng): AffixKey {
  let x = r() * pool.reduce((s, k) => s + poolWeight(k), 0);
  let i = 0;
  while (i < pool.length - 1 && x >= poolWeight(pool[i] as AffixKey)) x -= poolWeight(pool[i++] as AffixKey);
  return pool.splice(i, 1)[0] as AffixKey;
}
