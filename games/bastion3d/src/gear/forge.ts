// The forge (data/forge.ts): salvage gear into materials, upgrade its main affix, reroll an affix, turn a socket; near
// a shop. No DOM.

import { type AffixKey, GEAR } from '../data/affixes.ts';
import { JEWEL_KEYS, type Jewel, MAT_KEYS, type MatCost, REROLL, SALVAGE_BAG, UPGRADE } from '../data/forge.ts';
import { BAG0, POT0 } from '../data/hero.ts';
import { heroRefresh, heroUnit } from '../heroes/hero.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { why } from '../sim/reason.ts';
import { SR } from '../sim/sim-rng.ts';
import { heroPower } from '../units/power.ts';
import { pickAffix, rollAffix } from './affix-roll.ts';
import type { Gear } from './gear.ts';
import { gearSlot } from './gear.ts';
import { ensureHoles, refund } from './gems.ts';
import { socketCount } from './jewels.ts';
import { affixPool } from './pools.ts';
import { meltGear, spared } from './reclaim.ts';
import { effective, slotLevel, track } from './upgrade.ts';

/** The gear in `slot`, if it holds gear. */
export function gearAt(slot: number): Gear | undefined {
  const it = G.hero.items[slot];
  return typeof it === 'object' && it ? it : undefined;
}
/** Why the hero can't forge now, or '': it works anywhere, it only has to be on the field. */
export const forgeHere = (): string => (heroUnit() ? '' : why('noHero'));

/** Why the hero can't work the gear in `slot` now, or ''. */
export function forgeCheck(slot: number): string {
  if (!G.hero.items[slot]) return why('emptySlot');
  if (!gearAt(slot) || gearAt(slot)?.shop) return why('shopNoForge');
  return forgeHere();
}

const afford = (c: MatCost): boolean => MAT_KEYS.every((k) => G.mats[k] >= (c[k] ?? 0));
function pay(c: MatCost, sign: number): void {
  for (const k of MAT_KEYS) G.mats[k] += sign * (c[k] ?? 0);
}

/** Why the gear in `slot` can't be salvaged now, or ''. */
export const salvageCheck = (slot: number): string => (gearAt(slot)?.keep ? why('keptGear') : forgeCheck(slot));

/** Breaks the gear in `slot` into materials (including the quality bonus roll). */
export function salvageApply(slot: number): void {
  const g = gearAt(slot);
  if (!g) return;
  G.hero.items[slot] = null;
  heroRefresh();
  meltGear(g);
  EV.emit(E.salvaged, G.hero.x, 0, G.hero.z, g.q);
}

/** Backpack slots the one-click salvage breaks, quality q at most (SALVAGE_BAG), in slot order: never what
 *  auto-salvage spares (reclaim.ts spared), soul box or artifact gear. */
export function bagSalvageSlots(q: number): number[] {
  const out: number[] = [];
  for (let i = BAG0; i < POT0; i++) {
    const g = gearAt(i);
    if (!g || g.shop || g.q > q || spared(g) || g.ink || g.ate !== undefined || g.art) continue;
    out.push(i);
  }
  return out;
}

/** Why the one-click backpack salvage can't run now, or ''. */
export function bagSalvageCheck(q: number): string {
  if (!Number.isInteger(q) || q < 0 || q > SALVAGE_BAG.topQ) return why('noChoice');
  const block = forgeHere();
  if (block) return block;
  return bagSalvageSlots(q).length ? '' : why('noBagSalvage');
}

/** Salvages every backpack gear bagSalvageSlots picks, each as a single salvage would. */
export function bagSalvageApply(q: number): void {
  for (const slot of bagSalvageSlots(q)) salvageApply(slot);
}

/** Why the gear in `slot` can't be upgraded now, or ''. */
export function upCheck(slot: number): string {
  const block = forgeCheck(slot);
  if (block) return block;
  const up = slotLevel(gearAt(slot) as Gear);
  if (up >= UPGRADE.max) return why('maxUp');
  return afford(UPGRADE.cost[up]) ? '' : why('noMats');
}

/** Spends the next level's materials; the upgrade holds with its odds. */
export function upApply(slot: number): void {
  const g = gearAt(slot);
  if (!g) return;
  const up = slotLevel(g);
  const was = heroPower();
  pay(UPGRADE.cost[up], -1);
  const ok = SR.loot() < UPGRADE.odds[up];
  if (ok) track()[gearSlot(g)] = up + 1;
  heroRefresh();
  const woke = ok && gearSlot(g) === 0 && effective(g) === UPGRADE.max;
  EV.emit(E.gearUp, G.hero.x, woke ? 1 : 0, G.hero.z, slotLevel(g), ok ? 1 + Math.max(0, heroPower() - was) : 0);
}

/** Affix kinds the gear could reroll into: its slot's pool less what it has. */
const fresh = (g: Gear): AffixKey[] => affixPool(GEAR[g.base].slot).filter((k) => !g.aff.some((a) => a.k === k));

/** A paid offer is bound to the equipment. -1 keeps the old roll. */
export function rerollCheck(slot: number, index?: number, pick?: number): string {
  const block = forgeCheck(slot);
  if (block) return block;
  const g = gearAt(slot) as Gear;
  if (g.aff.length < 2) return why('noAffix');
  if (pick !== undefined)
    return index === undefined && g.ink && Number.isInteger(pick) && pick >= -1 && pick < g.ink.choices.length
      ? ''
      : why('noChoice');
  if (g.ink || index === undefined || !Number.isInteger(index) || index < 1 || !g.aff[index]) return why('noChoice');
  if (fresh(g).length < 3) return why('noOtherAffix');
  return afford(REROLL.cost) ? '' : why('noMats');
}

export function rerollApply(slot: number, index?: number, pick?: number): void {
  const g = gearAt(slot);
  if (!g || rerollCheck(slot, index, pick)) return;
  if (g.ink && pick !== undefined) {
    if (pick >= 0) g.aff[g.ink.index] = g.ink.choices[pick];
    delete g.ink;
    heroRefresh();
    if (pick >= 0) EV.emit(E.gearReroll, G.hero.x, 0, G.hero.z, g.q);
  } else if (index !== undefined) {
    pay(REROLL.cost, -1);
    const pool = fresh(g);
    g.ink = {
      index,
      choices: Array.from({ length: 3 }, () => {
        const a = rollAffix(pickAffix(pool, SR.loot), g.q, g.lv, SR.loot);
        return a;
      }),
    };
  }
}

export function socketCheck(slot: number, hole?: number, jewel?: Jewel | null): string {
  const block = forgeCheck(slot);
  if (block) return block;
  const g = gearAt(slot) as Gear;
  if (hole === undefined || !Number.isInteger(hole) || hole < 0 || hole >= socketCount(g)) return why('noSocket');
  const old = g.holes?.[hole] ?? null;
  if (old === jewel) return why('noChoice');
  if (jewel === null) return '';
  return jewel && JEWEL_KEYS.includes(jewel) && G.mats[jewel] ? '' : why('noStone');
}
export function socketApply(slot: number, hole?: number, jewel?: Jewel | null): void {
  const g = gearAt(slot);
  if (!g || hole === undefined || jewel === undefined || socketCheck(slot, hole, jewel)) return;
  ensureHoles(g);
  if (!g.holes) return;
  const old = g.holes[hole];
  if (jewel) G.mats[jewel]--;
  if (old) refund(old);
  g.holes[hole] = jewel;
  heroRefresh();
  EV.emit(E.socketed, G.hero.x, 0, G.hero.z, 0, jewel ? JEWEL_KEYS.indexOf(jewel) : -1);
}

/** Why the gear in `slot` can't be locked or unlocked now, or '' (any gear the hero carries, worn or not). */
export function keepCheck(slot: number): string {
  if (!G.hero.items[slot]) return why('emptySlot');
  return gearAt(slot) ? '' : why('keepGearOnly');
}

/** Locks or unlocks the gear in `slot` (Gear.keep). */
export function keepApply(slot: number): void {
  const g = gearAt(slot);
  if (!g) return;
  if (g.keep) delete g.keep;
  else g.keep = true;
}
