// Hero (data/hero.ts): stats from level and carried items, level-ups, the six-slot inventory (shop item stacks,
// use cooldowns), shopping.
import { type Building, nearBuilding } from '../buildings/buildings.ts';
import { STAT_CAP } from '../data/affixes.ts';
import { unitDef } from '../data/def-shape.ts';
import { HERO, HERO_KINDS, HERO_TOTAL_SLOTS, HEROES, type HeroKind } from '../data/hero.ts';
import { IDEF, ITEM_CD_GROUPS, type ItemCdGroup, type ItemDef, type ItemKey, isConsumable } from '../data/items.ts';
import { SETS } from '../data/sets.ts';
import type { DmgSkill, TalentDef } from '../data/skills.ts';
import { UDEF, type UnitDef, type UnitKey } from '../data/units.ts';
import { healable, purify, purifyGold } from '../gear/curses.ts';
import { type Gear, gearSell, gearStats } from '../gear/gear.ts';
import { setPieces } from '../gear/sets.ts';
import { socketedBonus } from '../gear/stones.ts';
import { IN, runGain } from '../meta/run-stats.ts';
import { treeBonus } from '../meta/tree.ts';
import { E, EV } from '../sim/events.ts';
import { G, heroKindDef } from '../sim/game-state.ts';
import { why } from '../sim/reason.ts';
import { SOL, type Soldier } from '../units/units.ts';
import { levelled } from './hero-attrs.ts';
import { applyConsumable, buffStep, consumableCheck } from './item-use.ts';

type StatBonus = Pick<ItemDef, 'hp' | 'dmg' | 'range' | 'spd' | 'rate' | 'armor' | 'crit' | 'evade'> & {
  critMul?: number;
};
/** What an inventory slot holds: a shop item (by key) or dropped gear. */
export type Carried = ItemKey | Gear;

/** Item kinds in IDEF order (event payloads carry the index). */
export const ITEM_KEYS = Object.keys(IDEF) as ItemKey[];

/** Adds a stat bonus (an item's or a talent's) to d; rate multiplies seconds per shot. */
function addStats(d: UnitDef, b: StatBonus): void {
  d.hp += b.hp ?? 0;
  d.dmg += b.dmg ?? 0;
  d.range += b.range ?? 0;
  d.spd += b.spd ?? 0;
  d.rate *= b.rate ?? 1;
  d.armor = (d.armor ?? 0) + (b.armor ?? 0);
  d.crit = (d.crit ?? 0) + (b.crit ?? 0);
  d.evade = (d.evade ?? 0) + (b.evade ?? 0);
  if (b.critMul) d.critMul = (d.critMul ?? 1) + b.critMul;
}

/** A carried thing's stat bonus. */
const carriedStats = (it: Carried): StatBonus => (typeof it === 'string' ? IDEF[it] : gearStats(it));

/** The talents picked so far. */
function pickedTalents(): TalentDef[] {
  const tiers = heroKindDef().talents;
  return G.hero.talents.flatMap((p, t): TalentDef[] => (p >= 0 ? [tiers[t].picks[p]] : []));
}

/** Talent multiplier of skill k's damage. A plain loop: cleave calls it per melee hit, allocates nothing. */
export function talentAmp(k: DmgSkill): number {
  const tiers = heroKindDef().talents;
  let m = 1;
  for (let t = 0; t < tiers.length; t++) {
    const p = G.hero.talents[t];
    if (p >= 0) m *= (tiers[t].picks[p] as TalentDef).amp?.[k] ?? 1;
  }
  return m;
}
/** Talent multiplier of every cooldown (per cast, may allocate). */
export const talentCdMul = (): number => pickedTalents().reduce((m, t) => m * (t.cdMul ?? 1), 1);
/** Talent additions to the aura radius. A plain loop: called per shot, allocates nothing. */
export function talentSum(f: 'auraR'): number {
  const tiers = heroKindDef().talents;
  let n = 0;
  for (let t = 0; t < tiers.length; t++) {
    const p = G.hero.talents[t];
    if (p >= 0) n += (tiers[t].picks[p] as TalentDef)[f] ?? 0;
  }
  return n;
}

/** The hero's own stats (kind, attributes, legacy tree) before gear, talents and sockets (shown green in the panel). */
export const heroBaseDef = (): UnitDef =>
  unitDef(levelled(UDEF[heroKindDef().unit], 1 + treeBonus('heroHp'), 1 + treeBonus('heroDmg')));
/** The hero's stats now: base grown by its attributes (hero-attrs.ts), plus what it carries and its talents. */
export function heroDef(): UnitDef {
  const d = heroBaseDef();
  for (let s = 0; s < HERO.slots; s++) {
    const it = G.hero.items[s];
    if (it) addStats(d, carriedStats(it));
  }
  for (const t of pickedTalents()) addStats(d, t);
  for (const b of socketedBonus()) addStats(d, b);
  if (setPieces('hunter') >= 2) d.crit = (d.crit ?? 0) + SETS.hunter.crit;
  d.crit = Math.min(d.crit ?? 0, STAT_CAP.crit);
  d.evade = Math.min(d.evade ?? 0, STAT_CAP.evade);
  return d;
}

/** The living hero, if any. */
export function heroUnit(): Soldier | undefined {
  const s = G.hero.slot >= 0 ? SOL[G.hero.slot] : undefined;
  return s?.alive && s.def.hero ? s : undefined;
}

/** Re-derives the hero's stats; its health moves by as much as its maximum did. */
export function heroRefresh(): void {
  const s = heroUnit();
  if (!s) return;
  const d = heroDef();
  s.hp = Math.max(1, Math.min(d.hp, s.hp + d.hp - s.def.hp));
  G.hero.mp = Math.max(0, Math.min(d.mana, G.hero.mp + d.mana - s.def.mana));
  s.def = d;
}

/** The hero kind whose unit is `unit`. */
const heroKindOf = (unit: UnitKey): HeroKind | undefined => HERO_KINDS.find((k) => HEROES[k].unit === unit);

/** A summoned or revived hero walks out of the altar; the first summon fixes the hero's kind. */
export function heroSpawned(s: Soldier): void {
  const h = G.hero;
  const kind = heroKindOf(s.def.key);
  if (!h.summoned && kind) {
    h.kind = kind;
    h.talents = HEROES[kind].talents.map(() => -1);
  }
  h.summoned = true;
  h.slot = s.slot;
  h.x = s.x;
  h.z = s.z;
  s.def = heroDef();
  s.hp = s.def.hp;
  h.mp = s.def.mana;
}

/** Per step: notices a fallen hero, follows where it stands (kill xp), applies level-ups. */
export function heroStep(): void {
  const h = G.hero;
  if (h.slot < 0) return;
  const s = SOL[h.slot];
  if (!s?.alive) {
    h.slot = -1;
    if (s) EV.emit(E.heroFell, s.x, 0, s.z);
    return;
  }
  h.x = s.x;
  h.z = s.z;
  const lv = h.level;
  while (h.level < HERO.maxLevel && h.xp >= HERO.xpTo[h.level - 1]) h.level++;
  if (h.level === lv) return;
  heroRefresh();
  if (healable(s)) s.hp = s.def.hp; // a level-up heals fully (WC3)
  EV.emit(E.heroLevel, s.x, 0, s.z, h.level);
}

/** A shop the hero stands near: within shopR m of its footprint. */
const nearShop = (s: Soldier): Building | undefined => nearBuilding(s.x, s.z, HERO.shopR, (b) => b.def.shop === true);

/** Why the hero can't trade (or forge) now, or ''. */
export function tradeCheck(): string {
  const s = heroUnit();
  if (!s) return why('noHero');
  return nearShop(s) ? '' : why('nearShop');
}

/** Most of shop item k one slot holds. */
export const stackOf = (k: ItemKey): number => IDEF[k].stack ?? 1;

/** The slot buying k fills: a stack of k with room, else the first free slot (-1: none). */
function buySlot(k: ItemKey): number {
  const { items, counts } = G.hero;
  for (let s = 0; s < items.length; s++) if (items[s] === k && counts[s] < stackOf(k)) return s;
  return items.indexOf(null);
}

/** Removes one of the shop item in `slot`; the last one empties the slot. */
function takeOne(slot: number): void {
  const h = G.hero;
  if (--h.counts[slot] > 0) return;
  h.items[slot] = null;
  h.counts[slot] = 0;
}

/** Why the hero can't buy item `key` now, or ''. */
export function buyCheck(key: string): string {
  const it: ItemDef | undefined = IDEF[key as ItemKey];
  if (!it) return why('noItem');
  const block = tradeCheck();
  if (block) return block;
  if (buySlot(it.key) < 0) return why('bagFull');
  return G.gold < it.gold ? why('noGold') : '';
}

export function buyApply(key: ItemKey): void {
  G.gold -= IDEF[key].gold;
  const slot = buySlot(key);
  G.hero.items[slot] = key;
  G.hero.counts[slot]++;
  heroRefresh();
  EV.emit(E.itemTrade, G.hero.x, 0, G.hero.z, ITEM_KEYS.indexOf(key), 1);
}

const itemAt = (slot: number): Carried | null => G.hero.items[slot] ?? null;

/** Why the hero can't sell the item in `slot` now, or ''. */
export function sellCheck(slot: number): string {
  const it = itemAt(slot);
  if (!it) return why('emptySlot');
  return typeof it === 'object' && it.curse ? why('cursedSell') : tradeCheck();
}

/** Why the cursed gear in `slot` can't be purified now, or ''. */
export function purifyCheck(slot: number): string {
  const it = itemAt(slot);
  if (typeof it !== 'object' || !it?.curse) return why('noCurse');
  const block = tradeCheck();
  if (block) return block;
  return G.gold < purifyGold(it) ? why('noGold') : '';
}

export function purifyApply(slot: number): void {
  const it = itemAt(slot);
  if (typeof it !== 'object' || !it?.curse) return;
  purify(it);
  heroRefresh();
}

/** Gold for selling shop item k back. */
export const itemSell = (k: ItemKey): number => Math.floor(IDEF[k].gold * HERO.sell);

export function sellApply(slot: number): void {
  const it = itemAt(slot);
  if (!it) return;
  if (typeof it === 'object') {
    G.hero.items[slot] = null;
    heroRefresh();
    G.gold += gearSell(it);
    runGain(IN.sale, gearSell(it), 0);
    EV.emit(E.gearSold, G.hero.x, 0, G.hero.z, gearSell(it), it.q);
    return;
  }
  takeOne(slot);
  heroRefresh();
  G.gold += itemSell(it);
  runGain(IN.sale, itemSell(it), 0);
  EV.emit(E.itemTrade, G.hero.x, 0, G.hero.z, ITEM_KEYS.indexOf(it), 0);
}

/** True when the hero carries shop item k in an active slot (0..HERO.slots - 1). Zero allocation. */
export function hasShopItem(k: ItemKey): boolean {
  const items = G.hero.items;
  for (let s = 0; s < HERO.slots; s++) if (items[s] === k) return true;
  return false;
}

/** Why the hero can't use the item in `slot` now, or ''. Gear works while carried; consumables cool their group. */
export function useCheck(slot: number): string {
  const key = itemAt(slot);
  if (!key) return why('emptySlot');
  const s = heroUnit();
  if (!s) return why('noHero');
  if (typeof key === 'object' || !isConsumable(IDEF[key])) return why('gearEffect');
  const d = IDEF[key];
  if (d.group && G.hero.itemCd[d.group] > 0) return why('itemCd');
  return consumableCheck(s, d);
}

export function useApply(slot: number): void {
  const s = heroUnit();
  const key = itemAt(slot);
  if (!s || !key || typeof key === 'object') return;
  const d = IDEF[key];
  applyConsumable(s, d);
  takeOne(slot);
  if (d.group) G.hero.itemCd[d.group] = d.cd ?? 0;
}

/** Moves slot `from` to `to` (stacks matching shop items when room allows, else swaps). */
export function moveItem(from: number, to: number): void {
  const { items: it, counts: n } = G.hero;
  const k = it[from];
  const room = typeof k === 'string' && k === it[to] ? stackOf(k) - n[to] : 0;
  if (room > 0) {
    const m = Math.min(room, n[from]);
    n[to] += m;
    n[from] -= m;
    if (n[from] === 0) it[from] = null;
    if (from < HERO.slots || to < HERO.slots) heroRefresh();
    return;
  }
  [it[from], it[to]] = [it[to], it[from]];
  [n[from], n[to]] = [n[to], n[from]];
  if (from < HERO.slots || to < HERO.slots) heroRefresh();
}
/** Per step: item use cooldowns and army-wide timed buffs run down. Allocates nothing. */
export function itemStep(dt: number): void {
  const cd = G.hero.itemCd;
  for (let i = 0; i < ITEM_CD_GROUPS.length; i++) {
    const g = ITEM_CD_GROUPS[i] as ItemCdGroup;
    if (cd[g] > 0) cd[g] = Math.max(0, cd[g] - dt);
  }
  buffStep(dt);
}
export const slotOk = (n: number): boolean => Number.isInteger(n) && n >= 0 && n < HERO_TOTAL_SLOTS;
