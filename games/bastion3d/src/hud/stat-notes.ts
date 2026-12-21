// One-line meanings of the selection panel's stat rows, shown above their source rows on hover.
import type { OrderKind } from '@wc3dev/rts/sim';
import { t } from '../i18n/t.ts';
import { pctOf } from './format.ts';

export const RANGE_NOTE = t`攻击的最远距离，米`;
export const SIGHT_NOTE = t`能看清的距离，米；夜晚和天气会缩短`;
export const evadeNote = (f: number): string => t`受到的普攻有 ${pctOf(f)} 几率落空`;
/** What each order means, for the 状态 row. */
export const ORDER_NOTE = {
  stop: t`待命：射程内自动开火`,
  move: t`移动：走到目标点，路上不还手`,
  attack: t`攻击移动：遇敌停下攻击`,
  target: t`攻击目标：只打指定的敌人`,
  hold: t`保持位置：原地不动，只打射程内的敌人`,
  patrol: t`巡逻：在两点之间来回，遇敌开火`,
} as const satisfies Record<OrderKind, string>;
