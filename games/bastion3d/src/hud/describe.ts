// Building, soldier and zombie descriptions built from the data tables, so the numbers in them never go stale.

import type { HaltOrder, OrderKind, PointOrder } from '@wc3dev/rts/sim';
import { type Gated, reqMissing } from '../buildings/tech.ts';
import { statLine } from '../buildings/upgrade.ts';
import { SLOT_NAME } from '../data/affixes.ts';
import { BLD_RULES } from '../data/building-rules.ts';
import type { BuildingDef } from '../data/buildings.ts';
import { CALDERA, FLAME_AURA, isGiant, SPELLS } from '../data/caldera.ts';
import {
  ARMOR_NAME,
  ARMOR_TYPES,
  type ArmorType,
  ATK_NAME,
  type AtkType,
  BUILDING_ARMOR,
  dmgMul,
} from '../data/damage.ts';
import { isHire, isMortar } from '../data/frontier.ts';
import { ECO_TICK } from '../data/game.ts';
import { HERO } from '../data/hero.ts';
import type { ItemDef } from '../data/items.ts';
import { MORTAR } from '../data/siege.ts';
import { SKILL } from '../data/skills.ts';
import { UDEF, type UnitDef } from '../data/units.ts';
import { HUMAN } from '../sim/faction.ts';
import { reasonText } from '../sim/reason.ts';
import { pctOf } from './format.ts';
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
  return `${s}护甲：${ARMOR_NAME[d.armorType ?? BUILDING_ARMOR]}${d.armor ? ` ${d.armor}` : ''}。`;
}

/** A building's short type under its name: wall, defence, army, economy or support. */
export function buildingKind(d: BuildingDef): string {
  if (d.wall) return '城墙';
  if (d.range) return '防御建筑';
  if (d.trains) return '军事建筑';
  if (d.ig || d.iw || d.pop || d.key === 'saw') return '经济建筑';
  return '辅助建筑';
}

/** The red 'requires' line of a building, unit or upgrade level: '需要<建筑名>' while a requirement is missing, else ''. */
export const needLine = (d: Gated): string => reasonText(reqMissing(HUMAN, d));

/** Attack type name with its multiplier vs each armor type, e.g. `穿刺（轻甲 ×2 / 中甲 ×0.75 / …）`. */
export const atkText = (atk: AtkType): string =>
  `${ATK_NAME[atk]}（${ARMOR_TYPES.map((a) => `${ARMOR_NAME[a]} ×${dmgMul(atk, a)}`).join(' / ')}）`;

/** Per-armor damage multipliers for `atk`, split into two short tooltip lines. */
export function atkMatrixLines(atk: AtkType): string[] {
  const pair = (a: ArmorType): string => `${ARMOR_NAME[a]} ×${dmgMul(atk, a)}`;
  return [ARMOR_TYPES.slice(0, 3).map(pair).join(' · '), ARMOR_TYPES.slice(3).map(pair).join(' · ')];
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

function mortarTip(d: UnitDef): string {
  return d.key === 'dwarf-mortar'
    ? `雇佣兵。射程 ${MORTAR.min}–${d.range} 米，溅射半径 ${MORTAR.shot.splash} 米，落点起火。${statLine(d)}。招募 ${d.bt} 秒，占 ${d.pop} 人口。`
    : `需要要塞。射程 ${MORTAR.min}–${d.range} 米，攻城伤害 ${d.dmg}，每 ${d.rate} 秒一发。` +
        `溅射半径 ${MORTAR.shot.splash} 米，落点起火。训练 ${d.bt} 秒，占 ${d.pop} 人口。`;
}
/** Command card tooltip of each order. */
export const ORDER_TIP = {
  move: '走到目标点，路上不还手',
  stop: '原地待命，射程内自动开火',
  hold: '原地不动，只打射程内的僵尸',
  attack: '点地面：攻击移动，遇敌停下射击；点僵尸：只打它',
  patrol: '在当前位置和目标点之间来回，遇敌开火',
} as const satisfies Record<PointOrder | HaltOrder, string>;

function pactTip(d: UnitDef): string {
  const ability =
    d.key === CALDERA
      ? `自动施放${Object.values(SPELLS).join('、')}。火焰光环对 ${FLAME_AURA.radius} 米内敌军每秒造成 10 加最大生命 0.3% 的伤害，首领免疫。`
      : '重拳近战，擅长攻城。';
  return `${ability}${statLine(d)}。招募 ${d.bt} 秒，占 ${d.pop} 人口。限一名，不可驻军。`;
}
/** What sets a soldier apart, from its data: mercenary contract, attack and armour type, taunt, critical hits. */
function traits(d: UnitDef): string {
  const hire = isHire(d.key) ? '雇佣兵，需占领矮人雇佣兵营。' : '';
  const kind = `${ATK_NAME[d.atkType ?? 'normal']}攻击，${ARMOR_NAME[d.armorType]}`;
  const taunt = d.taunt ? `，吸引 ${d.taunt} 米内的僵尸攻击自己` : '';
  const crit = d.crit ? `，${pctOf(d.crit)} 几率造成 ×${d.critMul ?? 2} 暴击` : '';
  return `${hire}${kind}${taunt}${crit}。`;
}
const soldierTip = (d: UnitDef): string =>
  `${traits(d)}${statLine(d)}。${isHire(d.key) ? '招募' : '训练'} ${d.bt} 秒，占 ${d.pop} 人口。`;
/** Command card tooltip of a trainable soldier or the hero. */
export const trainTip = (d: UnitDef): string =>
  isGiant(d.key)
    ? pactTip(d)
    : isMortar(d.key)
      ? mortarTip(d)
      : d.key === 'priest'
        ? `每 2 秒治疗 8 米内生命比例最低的己方单位 25 点，英雄减半。范围内阵亡的士兵不会尸变。训练 ${d.bt} 秒，占 ${d.pop} 人口。`
        : d.hero
          ? `英雄，只能有一位。${statLine(d)}。召唤 ${d.bt} 秒，占 ${d.pop} 人口。` +
            `阵亡后可在祭坛复活（${HERO.revive.gold} 金、${HERO.revive.wood} 木），保留等级和物品。`
          : d.summon
            ? `召唤单位（存在 ${SKILL.raiseghoul.dur} 秒，不占人口）。${statLine(d)}。`
            : soldierTip(d);

const ITEM_STAT = { hp: '生命', dmg: '攻击', range: '射程', spd: '移速', armor: '护甲' } as const;
/** How an item works: shop gear '穿在护甲栏'（its slot）, a consumable '用完即消失', its stack and use cooldown. */
export function itemUse(it: ItemDef): string {
  if (it.slot) return `穿在${SLOT_NAME[it.slot]}栏`;
  const stack = it.stack ? `，每格最多 ${it.stack} 个` : '';
  return `用完即消失${stack}${it.cd ? `，冷却 ${it.cd} 秒` : ''}`;
}
/** What an item does, as '攻击 +8（穿在武器栏）' or '恢复 320 生命（用完即消失，…）'. */
export const itemTip = (it: ItemDef): string => `${itemStats(it).join('，')}（${itemUse(it)}）`;
/** An item's effects one by one, e.g. ['生命 +180', '护甲 +4'] or ['恢复 320 生命']. */
export function itemStats(it: ItemDef): string[] {
  if (it.heal) return [`恢复 ${it.heal} 生命`];
  if (it.haste) return [`全军攻速提升、移速 +25%，持续 ${it.haste} 秒`];
  if (it.tp) return [`将英雄与 ${it.tp} 米内友军传回指挥中心并恢复 ${it.tpHeal ?? 0} 生命`];
  const parts = Object.entries(ITEM_STAT).flatMap(([k, name]) => {
    const v = it[k as keyof typeof ITEM_STAT];
    return v ? [`${name} +${v}`] : [];
  });
  if (it.recovery) parts.push(`命中回血 +${it.recovery}`);
  if (it.rate) parts.push(`攻速 +${Math.round((1 / it.rate - 1) * 100)}%`);
  if (it.crit) parts.push(`暴击几率 +${pctOf(it.crit)}`);
  if (it.evade) parts.push(`闪避 +${pctOf(it.evade)}`);
  if (it.frostR) parts.push(`普攻减速 ${it.frostR} 米内僵尸 ${it.frostDur ?? 3} 秒`);
  if (it.lifesteal) parts.push(`普攻吸血 ${pctOf(it.lifesteal)}`);
  return parts;
}
