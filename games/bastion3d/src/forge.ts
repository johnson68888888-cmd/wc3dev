// The forge (data/forge.ts): salvage gear into materials, upgrade its main affix, reroll an affix, turn a socket; near
// a shop. No DOM.
import { type AffixKey, GEAR, KIND_POOL } from './data/affixes.ts';
import { MAT_KEYS, type MatCost, REROLL, SALVAGE, SALVAGE_SHARD, UPGRADE } from './data/forge.ts';
import { STONE_KEYS } from './data/stones.ts';
import { E, EV } from './events.ts';
import { G } from './game-state.ts';
import { affixValue, type Gear } from './gear.ts';
import { heroRefresh, tradeCheck } from './hero.ts';
import { SR } from './sim-rng.ts';
import { fuseShards, nextStone, socketTurn } from './stones.ts';

/** The gear in `slot`, if it holds gear. */
function gearAt(slot: number): Gear | undefined {
  const it = G.hero.items[slot];
  return typeof it === 'object' && it ? it : undefined;
}
/** Why the hero can't work the gear in `slot` at a forge now, or ''. */
function forgeCheck(slot: number): string {
  if (!G.hero.items[slot]) return '这一格是空的';
  if (!gearAt(slot)) return '商店物品不能锻造';
  return tradeCheck();
}

const afford = (c: MatCost): boolean => MAT_KEYS.every((k) => G.mats[k] >= (c[k] ?? 0));
function pay(c: MatCost, sign: number): void {
  for (const k of MAT_KEYS) G.mats[k] += sign * (c[k] ?? 0);
}

/** Why the gear in `slot` can't be salvaged now, or '' (cursed gear must be purified first). */
export const salvageCheck = (slot: number): string =>
  gearAt(slot)?.curse ? '诅咒装备不能分解，需要净化' : forgeCheck(slot);

/** Breaks the gear in `slot` into materials (a purple item may also give a shard). */
export function salvageApply(slot: number): void {
  const g = gearAt(slot);
  if (!g) return;
  G.hero.items[slot] = null;
  heroRefresh();
  pay(SALVAGE[g.q] ?? {}, 1);
  if (g.q === SALVAGE_SHARD.q && SR.loot() < SALVAGE_SHARD.odds) G.mats.shard++;
  if (g.sock) G.stones[g.sock]++;
  fuseShards();
  EV.emit(E.salvaged, G.hero.x, 0, G.hero.z, g.q);
}

/** Why the gear in `slot` can't be upgraded now, or ''. */
export function upCheck(slot: number): string {
  const why = forgeCheck(slot);
  if (why) return why;
  const up = gearAt(slot)?.up ?? 0;
  if (up >= UPGRADE.max) return '已经强化到最高级';
  return afford(UPGRADE.cost[up]) ? '' : '材料不足';
}

/** Spends the next level's materials; the upgrade holds with its odds. */
export function upApply(slot: number): void {
  const g = gearAt(slot);
  if (!g) return;
  const up = g.up ?? 0;
  pay(UPGRADE.cost[up], -1);
  const ok = SR.loot() < UPGRADE.odds[up];
  if (ok) g.up = up + 1;
  heroRefresh();
  EV.emit(E.gearUp, G.hero.x, 0, G.hero.z, g.up ?? 0, ok ? 1 : 0);
}

/** Affix kinds the gear could reroll into: its kind's pool less what it has. */
const fresh = (g: Gear): AffixKey[] => KIND_POOL[GEAR[g.base].kind].filter((k) => !g.aff.some((a) => a.k === k));

/** Why the gear in `slot` can't be rerolled now, or ''. */
export function rerollCheck(slot: number): string {
  const why = forgeCheck(slot);
  if (why) return why;
  const g = gearAt(slot) as Gear;
  if (g.aff.length < 2) return '没有可以重铸的词条';
  if (fresh(g).length === 0) return '没有别的词条可换';
  return afford(REROLL.cost) ? '' : '材料不足';
}

/** Replaces one random affix besides the main one with a new kind, rolled at the item's level and quality. */
export function rerollApply(slot: number): void {
  const g = gearAt(slot);
  if (!g) return;
  pay(REROLL.cost, -1);
  const i = 1 + Math.floor(SR.loot() * (g.aff.length - 1));
  const pool = fresh(g);
  const k = pool[Math.floor(SR.loot() * pool.length)] as AffixKey;
  g.aff[i] = { k, v: affixValue(k, g.lv, g.q, SR.loot()) };
  heroRefresh();
  EV.emit(E.gearReroll, G.hero.x, 0, G.hero.z, g.q);
}

/** Why the socket of the gear in `slot` can't turn now, or ''. */
export function socketCheck(slot: number): string {
  const why = forgeCheck(slot);
  if (why) return why;
  const g = gearAt(slot) as Gear;
  if (g.sock === undefined) return '这件装备没有镶嵌孔';
  return g.sock || nextStone(g) ? '' : '没有魂石';
}

/** Turns the socket of the gear in `slot` to the next stone in stock (or empties it). */
export function socketApply(slot: number): void {
  const g = gearAt(slot);
  if (!g) return;
  socketTurn(g);
  heroRefresh();
  EV.emit(E.socketed, G.hero.x, 0, G.hero.z, 0, g.sock ? STONE_KEYS.indexOf(g.sock) : -1);
}
