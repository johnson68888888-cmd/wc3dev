// Building, soldier and zombie descriptions built from the data tables, so the numbers in them never go stale.
import type { HaltOrder, OrderKind, PointOrder } from '@wc3dev/rts/sim';
import { AFFIX, type AffixKey } from '../data/affixes.ts';
import { BLD_RULES, type BuildingDef } from '../data/buildings.ts';
import { ECO_TICK } from '../data/game.ts';
import { HERO } from '../data/hero.ts';
import type { ItemDef } from '../data/items.ts';
import { UDEF, type UnitDef } from '../data/units.ts';
import type { ZombieType } from '../data/zombies.ts';
import { type Gear, gearName, gearSell } from '../gear.ts';
import { armorTake } from '../units.ts';
import { statLine } from '../upgrade.ts';
import { trainKey } from './hotkeys.ts';

/** Build-bar text for a building type: its note, then weapon, population, income and special rules. */
export function buildingInfo(d: BuildingDef): string {
  const R = BLD_RULES;
  let s = d.note ?? '';
  if (d.range) s += `${statLine(d)}。`;
  if (d.pop) s += `+${d.pop} 人口。`;
  const income = [d.ig ? `+${d.ig} 金` : '', d.iw ? `+${d.iw} 木` : ''].filter(Boolean).join(' ');
  if (income) s += `每 ${ECO_TICK} 秒 ${income}。`;
  if (d.key === 'saw')
    s += `${R.sawReach} 米内每 ${R.treesPerWood} 棵树每 ${ECO_TICK} 秒 +1 木（最多 +${R.sawWood}）。`;
  if (d.key === 'house') s += `被攻破时涌出 ${R.houseZombies} 只行尸。`;
  if (d.trains && d.key !== 'altar')
    s += `训练${d.trains.map((k, i) => `${UDEF[k].name}（${trainKey(i)}）`).join('和')}。`;
  return s;
}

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
const pctOf = (f: number): string => `${Math.round(f * 100)}%`;
/** What an item does, as '攻击 +8' or '恢复 250 生命（用完即消失）'. */
export function itemTip(it: ItemDef): string {
  if (it.heal) return `恢复 ${it.heal} 生命（用完即消失）`;
  const parts = Object.entries(ITEM_STAT).flatMap(([k, name]) => {
    const v = it[k as keyof typeof ITEM_STAT];
    return v ? [`${name} +${v}`] : [];
  });
  if (it.rate) parts.push(`攻速 +${Math.round((1 / it.rate - 1) * 100)}%`);
  if (it.crit) parts.push(`暴击几率 +${pctOf(it.crit)}`);
  if (it.evade) parts.push(`闪避 +${pctOf(it.evade)}`);
  return `${parts.join('，')}（携带即生效）`;
}

/** One rolled affix as text, e.g. '攻击 +9' or '暴击率 +4.5%'. */
function affixText(k: AffixKey, v: number): string {
  const pct = k === 'rate' || k === 'crit' || k === 'evade' || k === 'critMul';
  return `${AFFIX[k].name} +${pct ? `${+(v * 100).toFixed(1)}%` : +v.toFixed(2)}`;
}
/** A dropped item's name, affixes (the main one first) and sale price. */
export const gearTip = (g: Gear): string =>
  `${gearName(g)}：${g.aff.map((a) => affixText(a.k, a.v)).join('，')}（携带即生效，出售 ${gearSell(g)} 金）`;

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
  ...armorRow(t.armor ?? 0),
  ...(t.evade ? ([['闪避', pctOf(t.evade)]] as Rows) : []),
  ['状态', asleep ? '沉睡' : '进攻'],
];
