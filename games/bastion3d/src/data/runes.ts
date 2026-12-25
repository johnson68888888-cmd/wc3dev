// Field runes (WC3 neutral map powerups): spawn on cleared camps and at dawn, picked up by the hero on touch.
import { t } from '../i18n/t.ts';

export interface RuneDef {
  name: string;
  desc: string;
  /** RGB pillar / gem colour in 3D view (loot-view.ts) */
  color: readonly [number, number, number];
  /** minimap marker colour */
  mini: string;
}

export const RUNE_RULE = {
  /** max active runes on the map at once */
  max: 6,
  /** hero pickup radius, m */
  pickR: 2.2,
  /** random wild rune spawn ring from camp centre, m */
  minDist: 28,
  maxDist: 62,
  /** runes placed at match start and added each dawn */
  startCount: 2,
  perDawn: 2,
  /** effect values */
  buffDur: 25,
  regenR: 18,
  gold: 220,
  wood: 120,
} as const;

export const RUNE_DEF = {
  dmg2x: {
    name: t`双倍伤害神符`,
    desc: t`全军 ${RUNE_RULE.buffDur} 秒内攻击伤害翻倍（×2）`,
    color: [1.0, 0.3, 0.14],
    mini: '#ff5226',
  },
  haste: {
    name: t`极速狂暴神符`,
    desc: t`全军 ${RUNE_RULE.buffDur} 秒内攻速大幅提升、移速 +25%`,
    color: [1.0, 0.84, 0.16],
    mini: '#ffd629',
  },
  regen: {
    name: t`恢复神符`,
    desc: t`立即回满英雄及 ${RUNE_RULE.regenR} 米内友军生命，并重置英雄全部技能冷却`,
    color: [0.18, 0.96, 0.56],
    mini: '#2ef58f',
  },
  gold: {
    name: t`藏宝神符`,
    desc: t`立即获得 ${RUNE_RULE.gold} 金币、${RUNE_RULE.wood} 木材与 1 颗随机宝石`,
    color: [0.35, 0.84, 1.0],
    mini: '#59d6ff',
  },
} as const satisfies Record<string, RuneDef>;

export type RuneKey = keyof typeof RUNE_DEF;
export const RUNE_KEYS = Object.keys(RUNE_DEF) as RuneKey[];
