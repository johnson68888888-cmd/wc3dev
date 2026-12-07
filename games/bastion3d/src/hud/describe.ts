// Building, soldier and zombie descriptions built from the data tables, so the numbers in them never go stale.
import type { OrderKind } from '@wc3dev/rts/sim';
import { BLD_RULES, type BuildingDef } from '../data/buildings.ts';
import { ECO_TICK } from '../data/game.ts';
import { TRAIN_ORDER, UDEF, type UnitDef } from '../data/units.ts';
import type { ZombieType } from '../data/zombies.ts';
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
  if (d.key === 'barracks') s += `训练${TRAIN_ORDER.map((k) => `${UDEF[k].name}（${trainKey(k)}）`).join('和')}。`;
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

type Rows = [string, string | number][];
/** Stat rows of a soldier: weapon, speed, kills and its current order. */
export const soldierRows = (d: UnitDef, kills: number, order: OrderKind): Rows => [
  ['攻击', d.dmg],
  ['射程', d.range],
  ['攻速', `${d.rate} 秒`],
  ['移速', d.spd],
  ['击杀', kills],
  ['状态', ORDER_NAME[order]],
];
/** Stat rows of a zombie: its attack on soldiers and buildings, speed and whether it sleeps. */
export const zombieRows = (t: ZombieType, asleep: boolean): Rows => [
  ['攻击', t.dmg === t.bdmg ? t.dmg : `${t.dmg}（建筑 ${t.bdmg}）`],
  ['攻速', `${t.atk} 秒`],
  ['移速', t.spd],
  ['状态', asleep ? '沉睡' : '进攻'],
];
