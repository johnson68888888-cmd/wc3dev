// What the picked dawn decrees add up to now (the top decree bar's hover): each one's total effect at its stacks and
// who it reaches. Values come from the sim's own decree helpers (tech-bonuses.ts, stat-mods.ts) where one exists.

import { BOON_VAL, type BoonKey } from '../data/boons.ts';
import { BDEF } from '../data/buildings.ts';
import { UDEF } from '../data/units.ts';
import {
  boonCount,
  campGoldMul,
  corpsePopChance,
  corpsePopDmg,
  fortressHpMul,
  goldBountyGold,
  heroPowerCdMul,
  xpRushMul,
} from '../meta/tech-bonuses.ts';
import { vampRateMul } from '../units/stat-mods.ts';
import { pctOf } from './format.ts';
import type { TipRow } from './stat-tip.ts';

/** A decree's total: one row per effect (value green), and who it reaches. */
export interface DecreeTotal {
  rows: TipRow[];
  scope: string;
}

const up = (k: string, v: string): TipRow => ({ k, v, good: true });
const num = (v: number): string => String(+v.toFixed(2));

const TOTALS: Record<BoonKey, (n: number) => DecreeTotal> = {
  towerBolt: () => {
    const B = BOON_VAL.towerBolt;
    return {
      rows: [up('连锁闪电几率', pctOf(B.chance)), up('跳跃', `${B.jumps} 次`), up('每跳伤害', String(B.dmg))],
      scope: '所有防御建筑的攻击',
    };
  },
  frostArrows: () => ({
    rows: [up('命中减速', `${BOON_VAL.frostArrows.dur} 秒`)],
    scope: '士兵、英雄和防御建筑的普通攻击',
  }),
  vampArmy: (n) => ({
    rows: [up('攻击间隔', `-${pctOf(1 - vampRateMul())}`), up('普攻吸血', pctOf(BOON_VAL.vampArmy.steal * n))],
    scope: '攻速：全军士兵和英雄；吸血：士兵（英雄不吸血）',
  }),
  goldBounty: () => ({ rows: [up('每次击杀', `+${goldBountyGold()} 金币`)], scope: '所有僵尸击杀' }),
  siegeBlast: (n) => ({
    rows: [
      up('伤害', `+${pctOf(BOON_VAL.siegeBlast.dmg * n)}`),
      up('溅射半径', `+${num(BOON_VAL.siegeBlast.splash * n)} 米`),
    ],
    scope: [BDEF.ballista.name, BDEF.catapult.name, BDEF.dock.name].join('、'),
  }),
  heroPower: (n) => ({
    rows: [up('技能冷却', `-${pctOf(1 - heroPowerCdMul())}`), up('伤害', `+${pctOf(BOON_VAL.heroPower.dmgMul * n)}`)],
    scope: '英雄的普攻和技能',
  }),
  reinforce: (n) => {
    const R = BOON_VAL.reinforce;
    return {
      rows: [up(UDEF.ranger.name, `${R.rangers * n} 名`), up(UDEF.guardsman.name, `${R.guards * n} 名`)],
      scope: '选取时在指挥中心召唤一次',
    };
  },
  corpsePop: () => ({
    rows: [up('死亡爆炸几率', pctOf(corpsePopChance())), up('爆炸伤害', `${corpsePopDmg()}`)],
    scope: `僵尸死亡处 ${BOON_VAL.corpsePop.r} 米内的僵尸`,
  }),
  fortress: (n) => ({
    rows: [up('生命上限', `+${pctOf(fortressHpMul() - 1)}`), up('每秒回复', `${BOON_VAL.fortress.regen * n} 生命`)],
    scope: '城墙和防御建筑',
  }),
  critFeast: (n) => ({
    rows: [
      up('暴击率', `+${pctOf(BOON_VAL.critFeast.crit * n)}`),
      up('暴击伤害', `+${num(BOON_VAL.critFeast.critMul * n)} 倍`),
    ],
    scope: '全军士兵和英雄',
  }),
  multiTower: (n) => ({ rows: [up('每次多射', `${BOON_VAL.multiTower * n} 支箭`)], scope: BDEF.tower.name }),
  xpRush: (n) => {
    const X = BOON_VAL.xpRush;
    return {
      rows: [
        up('营地英雄经验', `+${pctOf(xpRushMul() - 1)}`),
        up('营地金币', `×${campGoldMul()}`),
        up('选取时获得', `${X.gold * n} 金 ${X.wood * n} 木`),
      ],
      scope: '英雄和清剿营地',
    };
  },
};

/** Decree k's total at the stacks picked now. */
export const decreeTotal = (k: BoonKey): DecreeTotal => TOTALS[k](boonCount(k));
