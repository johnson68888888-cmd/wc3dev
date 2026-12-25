// Building, soldier and zombie descriptions built from the data tables, so the numbers in them never go stale.

import type { HaltOrder, OrderKind, PointOrder } from '@wc3dev/rts/sim';
import { type Gated, reqMissing } from '../buildings/tech.ts';
import { statLine } from '../buildings/upgrade.ts';
import { SLOT_NAME } from '../data/affixes.ts';
import { isLord, LORD_TURNS, LORDS, MAGE_MOVES } from '../data/arcane.ts';
import { type ArcaneGuard, isArcaneGuard, mageOfGuard } from '../data/arcane-wild.ts';
import { BLD_RULES } from '../data/building-rules.ts';
import type { BuildingDef } from '../data/buildings.ts';
import { CALDERA, FLAME_AURA, SPELLS } from '../data/caldera.ts';
import { UNIT_CAP } from '../data/court-hires.ts';
import type { CourtId } from '../data/court-wild.ts';
import {
  ARMOR_NAME,
  ARMOR_TYPES,
  type ArmorType,
  ATK_NAME,
  type AtkType,
  BUILDING_ARMOR,
  dmgMul,
} from '../data/damage.ts';
import type { MechDef } from '../data/def-shape.ts';
import { isHire, isMortar, WARDENS } from '../data/frontier.ts';
import { ECO_TICK } from '../data/game.ts';
import type { HallGuard } from '../data/hall-posts.ts';
import { HERO } from '../data/hero.ts';
import type { ItemDef } from '../data/items.ts';
import { isGiant, STAG } from '../data/lords.ts';
import { MINISTRY } from '../data/priest.ts';
import { MORTAR } from '../data/siege.ts';
import { SKILL } from '../data/skills.ts';
import { isForm, MOVES, TURNS } from '../data/sky-boss.ts';
import { isUnit, UNIT, type UnitId } from '../data/sky-units.ts';
import { COURT } from '../data/tide.ts';
import { UDEF, type UnitDef } from '../data/units.ts';
import { currentLang, t, tr } from '../i18n/t.ts';
import { HUMAN } from '../sim/faction.ts';
import { reasonText } from '../sim/reason.ts';
import { pctOf } from './format.ts';
import { trainKey } from './hotkeys.ts';

/** Joins non-empty sentence clauses with a space in English and tightly in Chinese. */
export const joinClauses = (parts: readonly string[]): string =>
  parts
    .map((p) => p.trim())
    .filter(Boolean)
    .join(currentLang() === 'en' ? ' ' : '');

/** Build-bar text for a building type: its note, then weapon, population, income and special rules. */
export function buildingInfo(d: BuildingDef): string {
  const R = BLD_RULES;
  const parts: string[] = [];
  if (d.note) parts.push(d.note);
  if (d.mech) parts.push(powerLine(d.mech));
  if (d.range) parts.push(t`${statLine(d)}。${atkText(d.atkType ?? 'normal')}。`);
  if (d.pop) parts.push(t`+${d.pop} 人口。`);
  const income = [d.ig ? t`+${d.ig} 金` : '', d.iw ? t`+${d.iw} 木` : ''].filter(Boolean).join(' ');
  if (income) parts.push(t`每 ${ECO_TICK} 秒 ${income}。`);
  if (d.key === 'saw')
    parts.push(t`${R.sawReach} 米内每 ${R.treesPerWood} 棵树每 ${ECO_TICK} 秒 +1 木（最多 +${R.sawWood}）。`);
  if (d.key === 'house') parts.push(t`被攻破时涌出 ${R.houseZombies} 只行尸。`);
  if (d.trains && d.key === 'barracks')
    parts.push(t`训练${d.trains.map((k, i) => t`${UDEF[k].name}（${trainKey(i)}）`).join(t`和`)}。`);
  parts.push(t`护甲：${ARMOR_NAME[d.armorType ?? BUILDING_ARMOR]}${d.armor ? ` ${d.armor}` : ''}。`);
  return joinClauses(parts);
}

/** What a machine gives to or takes from the grid. */
const powerLine = ({ power }: MechDef): string => (power > 0 ? t`发电 ${power}。` : t`耗电 ${-power}。`);

/** A building's short type under its name: wall, defence, army, economy or support. */
export function buildingKind(d: BuildingDef): string {
  if (d.spire) return t`奥术塔`;
  if (d.mech) return d.range ? t`机械塔` : t`电力设施`;
  if (d.wall) return t`城墙`;
  if (d.range) return t`防御建筑`;
  if (d.key === 'lordAltar') return t`奇迹建筑`;
  if (d.trains) return t`军事建筑`;
  if (d.ig || d.iw || d.pop || d.key === 'saw') return t`经济建筑`;
  return t`辅助建筑`;
}

/** The red 'requires' line of a building, unit or upgrade level: '需要<建筑名>' while a requirement is missing, else ''. */
export const needLine = (d: Gated): string => reasonText(reqMissing(HUMAN, d));

/** Attack type name with its multiplier vs each armor type, e.g. `穿刺（轻甲 ×2 / 中甲 ×0.75 / …）`. */
export const atkText = (atk: AtkType): string =>
  t`${ATK_NAME[atk]}（${ARMOR_TYPES.map((a) => `${ARMOR_NAME[a]} ×${dmgMul(atk, a)}`).join(' / ')}）`;

/** Per-armor damage multipliers for `atk`, split into two short tooltip lines. */
export function atkMatrixLines(atk: AtkType): string[] {
  const pair = (a: ArmorType): string => `${ARMOR_NAME[a]} ×${dmgMul(atk, a)}`;
  return [ARMOR_TYPES.slice(0, 3).map(pair).join(' · '), ARMOR_TYPES.slice(3).map(pair).join(' · ')];
}

/** What a soldier is doing, by order kind. */
export const ORDER_NAME = {
  stop: t`待命`,
  move: t`移动`,
  attack: t`攻击移动`,
  target: t`攻击目标`,
  hold: t`保持位置`,
  patrol: t`巡逻`,
} as const satisfies Record<OrderKind, string>;

function mortarTip(d: UnitDef): string {
  return d.key === 'dwarf-mortar'
    ? t`雇佣兵。射程 ${MORTAR.min}–${d.range} 米，溅射半径 ${MORTAR.shot.splash} 米，落点起火。${statLine(d)}。招募 ${d.bt} 秒，占 ${d.pop} 人口。`
    : joinClauses([
        t`需要要塞。射程 ${MORTAR.min}–${d.range} 米，攻城伤害 ${d.dmg}，每 ${d.rate} 秒一发。`,
        t`溅射半径 ${MORTAR.shot.splash} 米，落点起火。训练 ${d.bt} 秒，占 ${d.pop} 人口。`,
      ]);
}
/** Command card tooltip of each order. */
export const ORDER_TIP = {
  move: t`走到目标点，路上不还手`,
  stop: t`原地待命，射程内自动开火`,
  hold: t`原地不动，只打射程内的僵尸`,
  attack: t`点地面：攻击移动，遇敌停下射击；点僵尸：只打它`,
  patrol: t`在当前位置和目标点之间来回，遇敌开火`,
} as const satisfies Record<PointOrder | HaltOrder, string>;

/** A fighter of the sunken court: what it casts by itself. */
const forgeTip = (id: UnitId): string =>
  isForm(id)
    ? joinClauses([
        t`自动施放${[...MOVES.J2, ...MOVES.J3].map((s) => s.name).join(t`、`)}。`,
        t`生命低于 ${Math.round(TURNS * 100)}% 后变身，变身时不受伤害，变身后生命全满`,
      ])
    : t`自动施放${UNIT[id].skill}：${UNIT[id].note}。`;
const courtTip = (id: CourtId): string =>
  joinClauses([
    t`自动施放${Object.values(COURT[id].skills)
      .map((s) => tr(s.name))
      .join(t`、`)}。`,
    id === 'T1' ? t`站稳后不会被击退。` : '',
    id === 'QE' ? t`每命中三次，下一次命中引发回流。` : '',
  ]);
function mageTip(guard: ArcaneGuard): string {
  const id = mageOfGuard(guard);
  const moves = (isLord(id) ? LORDS : [id]).flatMap((form) => MAGE_MOVES[form].slice(1).map((m) => m.name));
  const [second, third] = LORD_TURNS.map((share) => Math.round(share * 100));
  return joinClauses([
    t`自动施放${moves.join(t`、`)}。`,
    isLord(id) ? t`生命低于 ${second}% 和 ${third}% 时变身，变身时不受伤害` : '',
  ]);
}
function guardTip(id: HallGuard): string {
  if (isArcaneGuard(id)) return mageTip(id);
  return isUnit(id) ? forgeTip(id) : courtTip(id);
}
function pactTip(d: UnitDef): string {
  const ability =
    d.key === CALDERA
      ? t`自动施放${Object.values(SPELLS).join(t`、`)}。火焰光环对 ${FLAME_AURA.radius} 米内敌军每秒造成 10 加最大生命 0.3% 的伤害，首领免疫。`
      : d.key === STAG
        ? t`自动施放荆棘血潮、万棘绽放和血角冲撞。`
        : d.key === 'tomb-oak'
          ? t`古树重击，擅长在前线承受伤害。`
          : d.guest
            ? guardTip(d.guest.id)
            : t`重拳近战，擅长攻城。`;
  return joinClauses([ability, t`${statLine(d)}。招募 ${d.bt} 秒，占 ${d.pop} 人口。限一名，不可驻军。`]);
}
/** Which landmark sells it, and what a guard of a hall casts by itself. */
function hireTip(d: UnitDef): string {
  if (!isHire(d.key)) return '';
  if (WARDENS.some((k) => k === d.key)) return t`雇佣兵，需占领守林人营地。`;
  if (!d.guest) return t`雇佣兵，需占领矮人雇佣兵营。`;
  const { id } = d.guest;
  const home = isUnit(id) ? t`雇佣兵，需占领三联机兵巢。` : t`雇佣兵，需占领潮汐神殿。`;
  return joinClauses([isArcaneGuard(id) ? t`雇佣兵，需占领星律学院。` : home, guardTip(id)]);
}
/** What sets a soldier apart, from its data: mercenary contract, attack and armour type, taunt, critical hits. */
function traits(d: UnitDef): string {
  const hire = hireTip(d);
  const heal =
    d.key === 'ivory-priestess'
      ? t`每 ${MINISTRY.interval} 秒治疗 ${MINISTRY.radius} 米内生命比例最低的友军 ${MINISTRY.amount} 点，英雄减半。`
      : '';
  const kind = t`${ATK_NAME[d.atkType ?? 'normal']}攻击，${ARMOR_NAME[d.armorType]}`;
  const taunt = d.taunt ? t`，吸引 ${d.taunt} 米内的僵尸攻击自己` : '';
  const crit = d.crit ? t`，${pctOf(d.crit)} 几率造成 ×${d.critMul ?? 2} 暴击` : '';
  const cap = UNIT_CAP[d.key];
  return joinClauses([hire, heal, t`${kind}${taunt}${crit}。`, cap ? t`最多 ${cap} 名。` : '']);
}
const soldierTip = (d: UnitDef): string =>
  joinClauses([traits(d), t`${statLine(d)}。${isHire(d.key) ? t`招募` : t`训练`} ${d.bt} 秒，占 ${d.pop} 人口。`]);
/** Command card tooltip of a trainable soldier or the hero. */
export const trainTip = (d: UnitDef): string =>
  isGiant(d.key)
    ? pactTip(d)
    : isMortar(d.key)
      ? mortarTip(d)
      : d.key === 'priest'
        ? t`每 2 秒治疗 8 米内生命比例最低的己方单位 25 点，英雄减半。范围内阵亡的士兵不会尸变。训练 ${d.bt} 秒，占 ${d.pop} 人口。`
        : d.hero
          ? joinClauses([
              t`英雄，只能有一位。${statLine(d)}。召唤 ${d.bt} 秒，占 ${d.pop} 人口。`,
              t`阵亡后可在祭坛复活（${HERO.revive.gold} 金、${HERO.revive.wood} 木），保留等级和物品。`,
            ])
          : d.summon
            ? t`召唤单位（存在 ${SKILL.raiseghoul.dur} 秒，不占人口）。${statLine(d)}。`
            : soldierTip(d);

const ITEM_STAT = { hp: t`生命`, dmg: t`攻击`, range: t`射程`, spd: t`移速`, armor: t`护甲` } as const;
/** How an item works: shop gear '穿在护甲栏'（its slot）, a consumable '用完即消失', its stack and use cooldown. */
export function itemUse(it: ItemDef): string {
  if (it.slot) return t`穿在${SLOT_NAME[it.slot]}栏`;
  const stack = it.stack ? t`，每格最多 ${it.stack} 个` : '';
  return t`用完即消失${stack}${it.cd ? t`，冷却 ${it.cd} 秒` : ''}`;
}
/** What an item does, as '攻击 +8（穿在武器栏）' or '恢复 320 生命（用完即消失，…）'. */
export const itemTip = (it: ItemDef): string => t`${itemStats(it).join(t`，`)}（${itemUse(it)}）`;
/** An item's effects one by one, e.g. ['生命 +180', '护甲 +4'] or ['恢复 320 生命']. */
export function itemStats(it: ItemDef): string[] {
  if (it.heal) return [t`恢复 ${it.heal} 生命`];
  if (it.haste) return [t`全军攻速提升、移速 +25%，持续 ${it.haste} 秒`];
  if (it.tp) return [t`将英雄与 ${it.tp} 米内友军传回指挥中心并恢复 ${it.tpHeal ?? 0} 生命`];
  const parts = Object.entries(ITEM_STAT).flatMap(([k, name]) => {
    const v = it[k as keyof typeof ITEM_STAT];
    return v ? [`${name} +${v}`] : [];
  });
  if (it.recovery) parts.push(t`命中回血 +${it.recovery}`);
  if (it.rate) parts.push(t`攻速 +${Math.round((1 / it.rate - 1) * 100)}%`);
  if (it.crit) parts.push(t`暴击几率 +${pctOf(it.crit)}`);
  if (it.evade) parts.push(t`闪避 +${pctOf(it.evade)}`);
  if (it.frostR) parts.push(t`普攻减速 ${it.frostR} 米内僵尸 ${it.frostDur ?? 3} 秒`);
  if (it.lifesteal) parts.push(t`普攻吸血 ${pctOf(it.lifesteal)}`);
  return parts;
}
