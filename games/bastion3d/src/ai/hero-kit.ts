// Hero equipment and healing decisions. Only an upgrade or a full bag warrants changing gear.
import { BLD, type Building } from '../buildings/buildings.ts';
import { BAG0, HERO, POT0 } from '../data/hero.ts';
import { HERO_AI as A } from '../data/hero-ai.ts';
import { IDEF } from '../data/items.ts';
import { purifyGold } from '../gear/curses.ts';
import { salvageCheck } from '../gear/forge.ts';
import { type Gear, gearSlot } from '../gear/gear.ts';
import { moveCheck } from '../gear/pickup.ts';
import type { Carried } from '../heroes/hero.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { gearGain, gearPower } from '../units/power.ts';
import type { Soldier } from '../units/units.ts';
import { playerDeputy } from './control-state.ts';
import { issue } from './issue.ts';

// The tooltip comparison rebuilds stats. Reuse a negative result until a slot changes or heroRefresh replaces def.
const checked: (Carried | null)[] = Array(POT0).fill(null);
let stats: Soldier['def'] | undefined;

function changed(s: Soldier): boolean {
  let dirty = stats !== s.def;
  stats = s.def;
  for (let i = 0; i < POT0; i++) {
    const item = G.hero.items[i];
    dirty ||= checked[i] !== item;
    checked[i] = item;
  }
  return dirty;
}

/** Positive target: equip from this slot. Negative: salvage from its absolute value. Zero: leave alone. */
export function kitChange(s: Soldier): number {
  if (!changed(s)) return 0;
  let best = 0;
  let gain = 0;
  let full = true;
  for (let i = BAG0; i < POT0; i++) {
    const g = G.hero.items[i];
    if (!g || typeof g === 'string') {
      full = false;
      continue;
    }
    const delta = gearGain(g);
    if (g.curse && !cleansable(s, g)) continue;
    if (delta > gain && !moveCheck(i, gearSlot(g))) {
      best = i;
      gain = delta;
    }
  }
  if (best || !full) return best;
  return worstSlot();
}

function worstSlot(): number {
  let best = 0;
  let low = Number.POSITIVE_INFINITY;
  for (let i = BAG0; i < POT0; i++) {
    const g = G.hero.items[i];
    if (!g || typeof g === 'string' || salvageCheck(i)) continue;
    const power = gearPower(g);
    if (power < low) {
      low = power;
      best = -i;
    }
  }
  return best;
}

export function changeKit(target: number): boolean {
  if (target < 0) return !issue({ t: 'salvage', slot: -target });
  const g = G.hero.items[target];
  return !!g && typeof g === 'object' && !issue({ t: 'moveItem', from: target, to: gearSlot(g) });
}

export function supplyShop(s: Soldier): Building | undefined {
  let shop: Building | undefined;
  let best = Number.POSITIVE_INFINITY;
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    if (!b.alive || !b.done || !b.def.shop || b.f !== s.f) continue;
    const d = Math.max(Math.abs(s.x - b.x), Math.abs(s.z - b.z)) - b.def.w / 2;
    if (d < best) {
      best = d;
      shop = b;
    }
  }
  return shop;
}

const heroGold = (): number => playerDeputy().army?.hero.gold ?? wallet(HUMAN).gold;

/** Cursed gear is worth wearing only where a shop can lift the curse and the hero's purse pays for it. */
export function cleansable(s: Soldier, g: Gear): boolean {
  return !!supplyShop(s) && heroGold() >= purifyGold(g);
}

/** The first worn cursed slot the hero can pay to purify, or -1. A curse drains or blocks every heal. */
export function cursedSlot(s: Soldier): number {
  for (let i = 0; i < BAG0; i++) {
    const g = G.hero.items[i];
    if (typeof g === 'object' && g?.curse && cleansable(s, g)) return i;
  }
  return -1;
}

/** Slot + 1 to purify now (standing at a shop), else 0. */
export function cleanseOrder(s: Soldier): number {
  const i = cursedSlot(s);
  const b = i < 0 ? undefined : supplyShop(s);
  if (!b || Math.max(Math.abs(s.x - b.x), Math.abs(s.z - b.z)) > b.def.w / 2 + HERO.shopR) return 0;
  return i + 1;
}

export function cleanse(target: number): boolean {
  return !issue({ t: 'purify', slot: target - 1 }, playerDeputy().army?.hero);
}

const buy = { t: 'buy', item: 'potion' } as const;

/** A slot to drink, or minus the number to buy when near a shop. */
export function potionOrder(s: Soldier): number {
  let count = 0;
  for (let i = POT0; i < G.hero.items.length; i++) {
    if (G.hero.items[i] !== 'potion') continue;
    if (s.hp < s.def.hp * A.drink && !G.hero.itemCd.heal) return i;
    count += G.hero.counts[i];
  }
  if (count >= A.bottles || wallet(HUMAN).gold < IDEF.potion.gold) return 0;
  const b = supplyShop(s);
  if (!b || Math.max(Math.abs(s.x - b.x), Math.abs(s.z - b.z)) > b.def.w / 2 + HERO.shopR) return 0;
  return count - A.bottles;
}

export function tendPotions(target: number): boolean {
  if (target > 0) return !issue({ t: 'use', slot: target });
  let done = false;
  for (let i = 0; i < -target; i++) {
    const budget = playerDeputy().army?.hero;
    if ((budget && budget.gold < IDEF.potion.gold) || issue(buy, budget)) break;
    done = true;
  }
  return done;
}
