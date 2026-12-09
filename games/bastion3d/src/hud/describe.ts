// Building, soldier and zombie descriptions built from the data tables, so the numbers in them never go stale.

import type { HaltOrder, OrderKind, PointOrder } from '@wc3dev/rts/sim';
import { BLD_RULES } from '../data/building-rules.ts';
import type { BuildingDef } from '../data/buildings.ts';
import { ARMOR_NAME, ARMOR_TYPES, ATK_NAME, type AtkType, BUILDING_ARMOR, dmgMul } from '../data/damage.ts';
import { ECO_TICK } from '../data/game.ts';
import { HERO } from '../data/hero.ts';
import type { ItemDef } from '../data/items.ts';
import { UDEF, type UnitDef } from '../data/units.ts';
import type { ZombieType } from '../data/zombies.ts';
import { reasonText } from '../reason.ts';
import { type Gated, reqMissing } from '../tech.ts';
import { armorTake } from '../units.ts';
import { statLine } from '../upgrade.ts';
import { trainKey } from './hotkeys.ts';

/** Build-bar text for a building type: its note, then weapon, population, income and special rules. */
export function buildingInfo(d: BuildingDef): string {
  const R = BLD_RULES;
  let s = d.note ?? '';
  if (d.range) s += `${statLine(d)}。${atkText(d.atkType ?? 'normal')}。`;
  if (d.pop) s += `+${d.pop} 人口。`;
  const income = [d.ig ? `+${d.ig} 金` : '', d.iw ? `+${d.iw} 木` : ''].filter(Boolean).join(' ');
  if (income) s += `每 ${ECO_TICK} 秒 ${income}。`;
  if (d.key === 'saw')
    s += `${R.sawReach} 米内每 ${R.treesPerWood} 棵树每 ${ECO_TICK} 秒 +1 木（最多 +${R.sawWood}）。`;
  if (d.key === 'house') s += `被攻破时涌出 ${R.houseZombies} 只行尸。`;
  if (d.trains && d.key !== 'altar')
    s += `训练${d.trains.map((k, i) => `${UDEF[k].name}（${trainKey(i)}）`).join('和')}。`;
  return `${s}护甲：${ARMOR_NAME[BUILDING_ARMOR]}。`;
}

/** The red 'requires' line of a building, unit or upgrade level: '需要<建筑名>' while a requirement is missing, else ''. */
export const needLine = (d: Gated): string => reasonText(reqMissing(d));

/** Attack type name with its multiplier vs each armor type, e.g. `穿刺（轻甲 ×2 / 中甲 ×0.75 / …）`. */
export const atkText = (atk: AtkType): string =>
  `${ATK_NAME[atk]}（${ARMOR_TYPES.map((a) => `${ARMOR_NAME[a]} ×${dmgMul(atk, a)}`).join(' / ')}）`;

/** What a soldier is doing, by order kind. */
export const ORDER_NAME = {
  stop: '待命',
  move: '移动',
  attack: '攻击移动',
  target: '攻击目标',
  hold: '保持位置',
  patrol: '巡逻',
} as const satisfies Record<OrderKind, string>;

/** Command card tooltip of each order. */
export const ORDER_TIP = {
  move: '走到目标点，路上不还手',
  stop: '原地待命，射程内自动开火',
  hold: '原地不动，只打射程内的僵尸',
  attack: '点地面：攻击移动，遇敌停下射击；点僵尸：只打它',
  patrol: '在当前位置和目标点之间来回，遇敌开火',
} as const satisfies Record<PointOrder | HaltOrder, string>;

/** Command card tooltip of a trainable soldier or the hero. */
export const trainTip = (d: UnitDef): string =>
  d.hero
    ? `英雄，只能有一位。${statLine(d)}。召唤 ${d.bt} 秒，占 ${d.pop} 人口。阵亡后可在祭坛复活（${HERO.revive * 100}% 价格），保留等级和物品。`
    : `${statLine(d)}。训练 ${d.bt} 秒，占 ${d.pop} 人口。`;

const ITEM_STAT = { hp: '生命', dmg: '攻击', range: '射程', spd: '移速', armor: '护甲' } as const;
export const pctOf = (f: number): string => `${Math.round(f * 100)}%`;
/** How an item works: '携带即生效', or for a potion '用完即消失', its stack and use cooldown. */
export function itemUse(it: ItemDef): string {
  if (!it.heal) return '携带即生效';
  const stack = it.stack ? `，每格最多 ${it.stack} 个` : '';
  return `用完即消失${stack}${it.cd ? `，冷却 ${it.cd} 秒` : ''}`;
}
/** What an item does, as '攻击 +8（携带即生效）' or '恢复 250 生命（用完即消失，…）'. */
export const itemTip = (it: ItemDef): string => `${itemStats(it).join('，')}（${itemUse(it)}）`;
/** An item's effects one by one, e.g. ['生命 +150', '护甲 +3'] or ['恢复 250 生命']. */
export function itemStats(it: ItemDef): string[] {
  if (it.heal) return [`恢复 ${it.heal} 生命`];
  const parts = Object.entries(ITEM_STAT).flatMap(([k, name]) => {
    const v = it[k as keyof typeof ITEM_STAT];
    return v ? [`${name} +${v}`] : [];
  });
  if (it.rate) parts.push(`攻速 +${Math.round((1 / it.rate - 1) * 100)}%`);
  if (it.crit) parts.push(`暴击几率 +${pctOf(it.crit)}`);
  if (it.evade) parts.push(`闪避 +${pctOf(it.evade)}`);
  return parts;
}

type Rows = [string, string | number][];
const armorRow = (a: number): Rows => (a ? [['护甲', `${a}（减伤 ${pctOf(1 - armorTake({ armor: a }))}）`]] : []);
/** WC3 combat rows a unit has: armor with its damage cut, crit odds × multiplier, evasion. */
function combatRows(d: UnitDef, crit: number): Rows {
  const rows: Rows = armorRow(d.armor ?? 0);
  if (crit) rows.push(['暴击', `${pctOf(crit)} × ${d.critMul ?? 1}`]);
  if (d.evade) rows.push(['闪避', pctOf(d.evade)]);
  return rows;
}
/** Stat rows of a soldier: weapon, speed, combat stats (`crit`: its odds now), kills and its current order. */
export const soldierRows = (d: UnitDef, kills: number, order: OrderKind, crit = 0): Rows => [
  ['攻击', d.dmg],
  ['射程', d.range],
  ['攻速', `${+d.rate.toFixed(2)} 秒`],
  ['移速', +d.spd.toFixed(2)],
  ['攻击类型', atkText(d.atkType)],
  ['护甲类型', ARMOR_NAME[d.armorType]],
  ...combatRows(d, crit),
  ['击杀', kills],
  ['状态', ORDER_NAME[order]],
];
/** Stat rows of a zombie: its attack on soldiers and buildings, speed and whether it sleeps. */
/** A zombie's stat rows; `pow` multiplies its hits (elites, camp guards, night). */
export const zombieRows = (t: ZombieType, asleep: boolean, pow = 1): Rows => [
  [
    '攻击',
    t.dmg === t.bdmg ? Math.round(t.dmg * pow) : `${Math.round(t.dmg * pow)}（建筑 ${Math.round(t.bdmg * pow)}）`,
  ],
  ['攻速', `${t.atk} 秒`],
  ['移速', t.spd],
  ['攻击类型', atkText(t.atkType)],
  ['护甲类型', ARMOR_NAME[t.armorType]],
  ...armorRow(t.armor ?? 0),
  ...(t.evade ? ([['闪避', pctOf(t.evade)]] as Rows) : []),
  ['状态', asleep ? '沉睡' : '进攻'],
];

/** A stat row as the selection panel lays it out: value pieces that never break inside, whole line or grid cell. */
export type StatLine = { k: string; segs: string[]; wide: boolean };
/** Text width in half-width units (CJK and full-width forms count 2); past this a value needs a whole line. */
const CELL_UNITS = 14;
const units = (s: string): number => [...s].reduce((n, c) => n + (c.charCodeAt(0) > 0x2e80 ? 2 : 1), 0);
/** Rows in grid order: short values in the aligned cell grid first, then long ones (attack table, materials) a
 *  line each, split after ' / ' and ' · ' so they only wrap between whole entries. */
export function statLines(rows: readonly (readonly [string, string | number])[]): StatLine[] {
  const lines = rows.map(([k, v]): StatLine => {
    const s = String(v);
    return { k, segs: s.split(/(?<= [/·] )/), wide: units(s) > CELL_UNITS };
  });
  return [...lines.filter((l) => !l.wide), ...lines.filter((l) => l.wide)];
}
