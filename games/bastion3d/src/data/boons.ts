// Wave boons (roguelite 3-choice decrees offered at each dawn): build-defining Warcraft 3 power spikes.
export interface BoonDef {
  name: string;
  desc: string;
  /** icon name in HUD icon registry */
  icon: string;
  /** max stacks allowed per run */
  max: number;
}

/** Tunable numbers for every wave boon (read by tech-bonuses.ts, boons.ts, combat-stats.ts, etc.). */
export const BOON_VAL = {
  towerBolt: { chance: 0.3, jumps: 3, r: 7, dmg: 40 },
  frostArrows: { dur: 2 },
  vampArmy: { rate: 0.85, steal: 0.15 },
  goldBounty: 2,
  siegeBlast: { dmg: 0.35, splash: 1.2 },
  heroPower: { cdMul: 0.8, dmgMul: 0.3 },
  reinforce: { rangers: 3, guards: 2 },
  corpsePop: { chance: 0.22, r: 2.8, dmg: 55 },
  fortress: { hp: 0.3, regen: 10 },
  critFeast: { crit: 0.15, critMul: 0.4 },
  multiTower: 1,
  xpRush: { xpMul: 0.5, gold: 180, wood: 100 },
} as const;

export const BOONS = {
  towerBolt: {
    name: '雷霆箭塔',
    desc: '箭塔与弩炮攻击有 30% 几率触发连锁闪电（跳 3 次，每次 40 伤害）',
    icon: 'leg:thunder',
    max: 1,
  },
  frostArrows: {
    name: '极寒箭雨',
    desc: '全军士兵与箭塔攻击命中令僵尸减速 2 秒',
    icon: 'frostOrb',
    max: 1,
  },
  vampArmy: {
    name: '嗜血狂潮',
    desc: '全军士兵攻击间隔缩短 15%，普攻附带 15% 吸血',
    icon: 'vampMask',
    max: 2,
  },
  goldBounty: {
    name: '赏金猎手',
    desc: '每击杀 1 只僵尸额外获得 +2 金币（可叠加）',
    icon: 'gold',
    max: 3,
  },
  siegeBlast: {
    name: '震天炮火',
    desc: '弩炮与投石机伤害 +35%，溅射范围 +1.2 米',
    icon: 'catapult',
    max: 2,
  },
  heroPower: {
    name: '神王降临',
    desc: '英雄所有技能冷却缩短 20%，英雄伤害 +30%',
    icon: 'dawn',
    max: 2,
  },
  reinforce: {
    name: '铁卫援军',
    desc: '立即在指挥中心免费召唤 3 名游侠与 2 名盾卫',
    icon: 'guardsman',
    max: 3,
  },
  corpsePop: {
    name: '瘟疫尸爆',
    desc: '僵尸死亡时 22% 几率爆炸，对 2.8 米内敌人造成 55 伤害',
    icon: 'leg:corpse',
    max: 2,
  },
  fortress: {
    name: '铜墙铁壁',
    desc: '城墙与防御塔生命上限 +30%，每秒自动回复 10 生命',
    icon: 'swall',
    max: 2,
  },
  critFeast: {
    name: '狂暴暴击',
    desc: '全军士兵与英雄暴击率 +15%，暴击伤害 +40%',
    icon: 'blade',
    max: 2,
  },
  multiTower: {
    name: '齐射要塞',
    desc: '所有箭塔每次额外多射 1 支箭矢（可叠加）',
    icon: 'tower',
    max: 2,
  },
  xpRush: {
    name: '战意沸腾',
    desc: '英雄经验 +50%，清剿营地金币翻倍，立刻获得 180 金 100 木',
    icon: 'scrollHaste',
    max: 2,
  },
} as const satisfies Record<string, BoonDef>;

export type BoonKey = keyof typeof BOONS;
export const BOON_KEYS = Object.keys(BOONS) as BoonKey[];
export const BOON_CHOICES = 3;
