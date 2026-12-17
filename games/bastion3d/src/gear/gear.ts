// Gear instances (data/affixes.ts, data/quality.ts): rolling a dropped item, its stats, its name and price. No DOM.
import type { Rng } from '@wc3dev/core';
import { type AffixKey, GEAR, type GearKey, slotOf } from '../data/affixes.ts';
import type { CurseKey } from '../data/curses.ts';
import { UPGRADE } from '../data/forge.ts';
import { BLOODBLADE, SOULBOX } from '../data/growth.ts';
import { type ArtifactDef, HERO } from '../data/hero.ts';
import { IDEF, type ItemKey, SHOP_BASE, SHOP_LV_GOLD } from '../data/items.ts';
import { LEGEND, LEGEND_POOL, type LegendKey } from '../data/legend.ts';
import { LOOT } from '../data/loot.ts';
import { Q, QUALITY } from '../data/quality.ts';
import { QUEST_KEYS, QUESTS, type QuestKey } from '../data/quests.ts';
import { SET_KEYS, SETS, type SetKey } from '../data/sets.ts';
import { STONES, type StoneKey } from '../data/stones.ts';
import { G, heroKindDef } from '../sim/game-state.ts';
import { pickAffix, rollAffix } from './affix-roll.ts';
import { curseRoll } from './curse-roll.ts';
import { affixPool, dropBases, heroBase, shopDef } from './pools.ts';
import { type SkillAffix, skillRoll } from './skill-gear.ts';

/** A rolled affix: its key, value (rate: fraction off the seconds per shot) and tier (1 best, AFFIX_TIERS; absent on
 *  affixes that do not roll by tier: devoured, cursed or legacy ones). */
export interface Affix {
  k: AffixKey;
  v: number;
  t?: number;
}
/** A dropped item: base, quality (QUALITY index), item level, affixes (the main one first), an orange item's legend.
 *  Plain data (saved). */
export interface Gear {
  base: GearKey;
  q: number;
  lv: number;
  aff: Affix[];
  leg?: LegendKey;
  /** A paid inscription stays on its item across saves and inventory moves. */
  ink?: { index: number; choices: Affix[] };
  /** a set piece: its set and piece index (data/sets.ts) */
  set?: SetKey;
  piece?: number;
  /** forge upgrade level, 1 to UPGRADE.max (data/forge.ts) */
  up?: number;
  /** a vault heirloom: the item level it grows back to (legacy-gear.ts) */
  heir?: number;
  /** a socket (null: empty) and the soul stone in it (stones.ts); undefined: no socket */
  sock?: StoneKey | null;
  /** a curse (curses.ts): stronger affixes, a price, stuck until purified */
  curse?: CurseKey;
  /** growth gear (data/growth.ts): hero kills while carried */
  grow?: number;
  /** a soul box (data/growth.ts SOULBOX): the affixes it devoured, and which one awakening locked (× lockMul) */
  ate?: Affix[];
  lock?: number;
  /** quest gear (data/quests.ts): its sealed condition, progress (quests.ts) and whether it awoke */
  quest?: QuestKey;
  qn?: number;
  woke?: boolean;
  /** the hero's artifact (data/artifact.ts), crafted at an altar */
  art?: boolean;
  /** bought at a shop: the shop item (data/items.ts) whose stats and effect it carries */
  shop?: ItemKey;
  /** locked by the player (middle click): never salvaged, sold, devoured or reclaimed */
  keep?: boolean;
  /** a skill affix (data/skill-affixes.ts; skill-gear.ts): the skill, its value and tier */
  sk?: SkillAffix;
}

/** Everything about g a slot or a tip shows, as one string: the HUD redraws a slot when it changes (forge actions
 *  change the same object in place, so the reference alone does not). */
export function gearVer(g: Gear): string {
  const sock = g.sock === undefined ? '' : (g.sock ?? '-');
  let v = `${g.q}.${g.lv}.${g.up ?? 0}.${sock}.${g.curse ?? ''}.${g.grow ?? ''}.${g.ate?.length ?? ''}`;
  v += `.${g.woke ? 1 : 0}.${g.keep ? 1 : 0}.${g.qn ?? ''}.${g.leg ?? ''}.${g.sk?.k ?? ''}${g.sk?.v ?? ''}`;
  for (const a of g.aff) v += `.${a.k}${a.v}`;
  return g.ink ? v + JSON.stringify(g.ink) : v;
}

/** The equipment slot (0..5, data/affixes.ts GEAR_SLOTS) g is worn in. */
export const gearSlot = (g: Gear): number => slotOf(g.base);

/** Shop item k as white gear of its slot (k must have one). */
export function shopGear(k: ItemKey): Gear {
  const d = IDEF[k];
  const base = heroBase(SHOP_BASE[d.slot ?? 'trinket']);
  return { base, q: Q.white, lv: Math.max(1, Math.round(d.gold / SHOP_LV_GOLD)), aff: [], shop: k };
}

function pick<T>(list: readonly T[], r: Rng): T {
  return list[Math.floor(r() * list.length)] as T;
}

/** Rolls an item of quality q and level lv from stream r: a base (an orange item: a legend and its base), its main
 *  affix, then distinct random ones. */
export function rollGear(q: number, lv: number, r: Rng): Gear {
  const leg = q === Q.orange ? pick<LegendKey>(G.hero.summoned ? LEGEND_POOL[G.hero.kind] : ['corpse'], r) : undefined;
  const g = rollOn(leg ? LEGEND[leg].base : pick(dropBases(), r), q, lv, r);
  if (leg) g.leg = leg;
  socketRoll(g, r);
  skillRoll(g, r);
  curseRoll(g, r);
  if (q === Q.purple && !g.curse && r() < QUESTS.chance) g.quest = pick(QUEST_KEYS, r);
  return g;
}

/** Rolls a set piece of item level lv from stream r: a set, a piece, then a purple item on the piece's base. */
export function rollSetPiece(lv: number, r: Rng): Gear {
  const set = pick(SET_KEYS, r);
  const piece = Math.floor(r() * SETS[set].pieces.length);
  const g = rollOn(SETS[set].pieces[piece].base, Q.purple, lv, r);
  g.set = set;
  g.piece = piece;
  socketRoll(g, r);
  return g;
}

/** The growth weapon at item level lv: plain, with its kill count at 0. */
export function rollGrowth(lv: number, r: Rng): Gear {
  const g = rollOn(BLOODBLADE.base, BLOODBLADE.q, lv, r);
  g.grow = 0;
  return g;
}

/** Artifact A at item level lv. */
export function rollArtifact(A: ArtifactDef, lv: number, r: Rng): Gear {
  const g = rollOn(A.base, A.q, lv, r);
  g.art = true;
  return g;
}

/** The soul box at item level lv, empty. */
export function rollSoulbox(lv: number, r: Rng): Gear {
  const g = rollOn(SOULBOX.base, SOULBOX.q, lv, r);
  g.ate = [];
  return g;
}

/** Growth gear: the blood blade (a weapon) or a soul box (a trinket). */
export const isGrowth = (g: Gear): boolean => g.grow !== undefined || g.ate !== undefined;

/** Attack a growth item adds now. */
export const growthDmg = (g: Gear): number => Math.min(BLOODBLADE.cap, Math.floor((g.grow ?? 0) / BLOODBLADE.per));
/** A growth item at its cap: awakened. */
export const awakened = (g: Gear): boolean =>
  g.ate ? g.ate.length >= SOULBOX.max : g.grow !== undefined && growthDmg(g) >= BLOODBLADE.cap;

/** Orange gear has a socket; purple gear has one with its odds (one draw for purple). */
function socketRoll(g: Gear, r: Rng): void {
  if (g.q === Q.orange || (g.q === Q.purple && r() < STONES.purpleSocket)) g.sock = null;
}

/** An item on `base`: its main affix (one tier better), then distinct random ones. */
function rollOn(key: GearKey, q: number, lv: number, r: Rng): Gear {
  const base = heroBase(key);
  const g = GEAR[base];
  const main = pick(g.main, r);
  const aff: Affix[] = [rollAffix(main, q, lv, r, true)];
  const pool: AffixKey[] = affixPool(g.slot).filter((k) => k !== main);
  for (let n = QUALITY[q].affixes; n > 0 && pool.length > 0; n--) aff.push(rollAffix(pickAffix(pool, r), q, lv, r));
  return { base, q, lv, aff };
}

/** Stat bonus of a carried item, in data/items.ts terms (rate multiplies seconds per shot). */
export interface GearStats {
  splash: number;
  recovery: number;
  hp: number;
  dmg: number;
  range: number;
  spd: number;
  rate: number;
  armor: number;
  crit: number;
  critMul: number;
  evade: number;
  /** attribute points; main: points of the wearer's primary attribute */
  main: number;
  str: number;
  agi: number;
  int: number;
}

function addAffix(b: GearStats, k: AffixKey, v: number): void {
  if (k === 'rate') b.rate *= 1 - v;
  else b[k] += v;
}

/** The upgrade tier of level lv (UPGRADE.tiers): -1 unupgraded, 0 from the first tier, tiers.length - 1 at the top. */
export const upTier = (lv: number): number => UPGRADE.tiers.filter((t) => lv >= t).length - 1;

/** What scales g's affixes: forge upgrades and an awakened quest item, all of them alike. */
export function affixMul(g: Gear): number {
  return (1 + UPGRADE.step * (g.up ?? 0)) * (g.woke ? QUESTS.mult : 1);
}

/** Adds shop item k's stats to b. */
function addShop(b: GearStats, k: ItemKey): void {
  const d = shopDef(k);
  b.recovery += d.recovery ?? 0;
  b.hp += d.hp ?? 0;
  b.dmg += d.dmg ?? 0;
  b.range += d.range ?? 0;
  b.spd += d.spd ?? 0;
  b.rate *= d.rate ?? 1;
  b.armor += d.armor ?? 0;
  b.crit += d.crit ?? 0;
  b.evade += d.evade ?? 0;
}

/** g's affixes (affixMul applied) and devoured ones as one stat bonus. */
export function gearStats(g: Gear): GearStats {
  const b: GearStats = {
    splash: 0,
    recovery: 0,
    hp: 0,
    dmg: 0,
    range: 0,
    spd: 0,
    rate: 1,
    armor: 0,
    crit: 0,
    critMul: 0,
    evade: 0,
    main: 0,
    str: 0,
    agi: 0,
    int: 0,
  };
  b.dmg += growthDmg(g);
  if (g.shop) addShop(b, g.shop);
  const mul = affixMul(g);
  for (const a of g.aff) addAffix(b, a.k, a.v * mul);
  g.ate?.forEach((a, i) => {
    addAffix(b, a.k, i === g.lock ? a.v * SOULBOX.lockMul : a.v);
  });
  return b;
}

/** Gold for selling g at a shop. */
export function gearSell(g: Gear): number {
  if (g.shop) return Math.floor(IDEF[g.shop].gold * HERO.sell);
  return Math.round(QUALITY[g.q].sell * (LOOT.sellLvBase + LOOT.sellLvStep * g.lv));
}

/** A legend, set piece, growth item or artifact: its own name; else quality and base. */
function ownName(g: Gear): string {
  if (g.shop) return shopDef(g.shop).name;
  if (g.art) return heroKindDef().artifact?.name ?? '神器';
  if (g.grow !== undefined) return `${awakened(g) ? '觉醒·' : ''}${BLOODBLADE.name}`;
  if (g.ate) return `${awakened(g) ? '觉醒·' : ''}${SOULBOX.name}`;
  if (g.leg) return LEGEND[g.leg].name;
  if (g.set) return SETS[g.set].pieces[g.piece ?? 0].name;
  return `${QUALITY[g.q].grade}${GEAR[g.base].name}`;
}

/** Shown name without the level: curse mark, own name, forge upgrade. */
export const gearTitle = (g: Gear): string =>
  `${g.curse ? '诅咒·' : g.woke ? '觉醒·' : ''}${ownName(g)}${g.up ? ` +${g.up}` : ''}`;
/** g's look class: 'set' or 'q<quality>' (the --q palette colours). */
export const gearLook = (g: Gear): string => (g.set ? 'set' : `q${g.q}`);
/** Shown name: title and item level. */
export const gearName = (g: Gear): string => `${gearTitle(g)}（${g.lv} 级）`;
