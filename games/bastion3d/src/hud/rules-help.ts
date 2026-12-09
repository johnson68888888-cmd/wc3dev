// Settings 机制 tab: structured rule entries (grouped + icon + concise brief + full formula tooltip) read live from
// the rule data tables, plus flat lines for rules-help.test.ts.
import { BLOAT } from '../data/bloat.ts';
import { BDEF } from '../data/buildings.ts';
import { COLLAPSE } from '../data/collapse.ts';
import { PILE } from '../data/corpse-pile.ts';
import { FATIGUE } from '../data/fatigue.ts';
import { SLOPE } from '../data/game.ts';
import { HEAT_HURT } from '../data/heat-hurt.ts';
import { LIGHTNING, LIGHTNING_RODS } from '../data/lightning.ts';
import type { MapSpec } from '../data/map.ts';
import { MORALE } from '../data/morale.ts';
import { MUD } from '../data/mud.ts';
import { NIGHT } from '../data/night.ts';
import { NIGHT_AIM } from '../data/night-aim.ts';
import { NOISE_CARRY } from '../data/noise-carry.ts';
import { OIL } from '../data/oil.ts';
import { RAM } from '../data/ram.ts';
import { SMOKE_CHOKE } from '../data/smoke-choke.ts';
import { UPKEEP } from '../data/upkeep.ts';
import { COLD, WEATHER_SIM } from '../data/weather-sim.ts';
import { WELL } from '../data/well.ts';
import { WOUNDED } from '../data/wounded.ts';
import type { IconName } from './icons/icon.tsx';
import { WEATHER_NAME } from './weather-text.ts';

type Weather = Exclude<MapSpec['weather'], 'clear'>;
const WEATHERS = ['rain', 'snow', 'fog'] as const satisfies readonly Weather[];
const per = (f: (w: Weather) => string): string => WEATHERS.map((w) => `${WEATHER_NAME[w]}${f(w)}`).join('、');

export type RuleGroup = 'env' | 'fire' | 'army' | 'horde';
export interface RuleEntry {
  group: RuleGroup;
  icon: IconName;
  name: string;
  brief: string;
  detail: string;
}
export const RULE_GROUPS: readonly { key: RuleGroup; name: string; icon: IconName }[] = [
  { key: 'env', name: '昼夜与天气', icon: 'status:stun' },
  { key: 'fire', name: '地形与火情', icon: 'stat:flame' },
  { key: 'army', name: '士兵与后勤', icon: 'arm:heavy' },
  { key: 'horde', name: '尸潮与攻防', icon: 'zombie' },
];

const entry = (group: RuleGroup, icon: IconName, name: string, brief: string, detail: string): RuleEntry => ({
  group,
  icon,
  name,
  brief,
  detail,
});

function envEntries(): RuleEntry[] {
  const rods = LIGHTNING_RODS.map((k) => BDEF[k].name).join('、');
  return [
    entry(
      'env',
      'stat:sight',
      '夜晚',
      `尸速×${NIGHT.spd} · 伤×${NIGHT.dmg} · 视野×${NIGHT.sight}`,
      `每波前 ${NIGHT.dusk} 秒入夜，开波后 ${NIGHT.len} 秒天亮；夜里僵尸移速 ×${NIGHT.spd}、伤害 ×${NIGHT.dmg}，我方索敌范围 ×${NIGHT.sight}`,
    ),
    entry(
      'env',
      'status:slow',
      '寒夜',
      `雪夜兵速×${COLD.spd} · ${COLD.warmR}m 火光免疫`,
      `雪地或下雪的夜里士兵移速 ×${COLD.spd}，靠近火焰或点亮的建筑（${COLD.warmR} 米内）不受影响`,
    ),
    entry(
      'env',
      'stat:flame',
      '天气·火势',
      `雨×${WEATHER_SIM.rain.fireSpread} · 雪×${WEATHER_SIM.snow.fireSpread} 蔓延`,
      `蔓延概率 ${per((w) => ` ×${WEATHER_SIM[w].fireSpread}`)}；树木燃烧时间 ${per((w) => ` ×${WEATHER_SIM[w].fireBurn}`)}`,
    ),
    entry(
      'env',
      'stat:speed',
      '天气·行动',
      `雨尸×${WEATHER_SIM.rain.zSpd} · 雪尸×${WEATHER_SIM.snow.zSpd} / 兵×${WEATHER_SIM.snow.sSpd}`,
      `僵尸移速 ${per((w) => ` ×${WEATHER_SIM[w].zSpd}`)}；士兵移速 ${per((w) => ` ×${WEATHER_SIM[w].sSpd}`)}`,
    ),
    entry(
      'env',
      'stat:crit',
      '雷击',
      `雨天劈高塔 ${LIGHTNING.rodDmg} 伤或引燃高树`,
      `雨天每 ${LIGHTNING.period} 秒有 ${LIGHTNING.odds * 100}% 概率落雷；` +
        `有建好的避雷建筑（${rods}）时 ${LIGHTNING.rodOdds * 100}% 劈中最高的一座，` +
        `造成 ${LIGHTNING.rodDmg} 点伤害并点燃相邻的树；否则随机取 ${LIGHTNING.tries} 格，点燃地势最高的树`,
    ),
  ];
}

function fireEntries(): RuleEntry[] {
  const wet = SLOPE.wet;
  return [
    entry(
      'fire',
      'move',
      '坡度',
      `上坡减速 · 下坡加速 · 雨雪加倍`,
      `上坡每单位坡度减速 ${SLOPE.up}、下坡加速 ${SLOPE.down}，` +
        `速度倍率限 ${SLOPE.min}～${SLOPE.max}；雨天上坡减速 ×${wet.rain.up}，雪地 ×${wet.snow.up}`,
    ),
    entry(
      'fire',
      'stat:water',
      '泥泞',
      `湿透地面移速 −${MUD.slow * 100}%`,
      `地面湿透时，雪地以外的行走单位移速 −${MUD.slow * 100}%`,
    ),
    entry(
      'fire',
      'status:burn',
      '热辐射',
      `紧贴燃烧物每秒 ${HEAT_HURT.dps} 伤`,
      `站在燃烧的树或建筑旁的士兵每秒受 ${HEAT_HURT.dps} 点伤害`,
    ),
    entry(
      'fire',
      'stat:evade',
      '浓烟',
      `烟团内士兵每秒 ${SMOKE_CHOKE.dps} 伤`,
      `站在烟团里的士兵每秒受 ${SMOKE_CHOKE.dps} 点伤害（英雄不受影响）`,
    ),
    entry(
      'fire',
      'well',
      '水井',
      `${WELL.r}m 减火势并给建筑降温`,
      `建好的水井每个火势节拍给 ${WELL.r} 米内燃烧的树和地面减 ${WELL.cut} 次火势，并让范围内可燃建筑每秒降温 ${WELL.cool}`,
    ),
    entry(
      'fire',
      'oil',
      '火油桶',
      `着火 ${OIL.fuse}s 爆 · ${OIL.r}m ${OIL.dmg} 魔伤`,
      `着火后 ${OIL.fuse} 秒爆炸，${OIL.r} 米内僵尸受 ${OIL.dmg} 点魔法伤害并燃烧，士兵受友伤，空地起火、可燃建筑着火`,
    ),
  ];
}

function armyEntries(): RuleEntry[] {
  const tiers = UPKEEP.tiers.map((t) => `超过 ${t.over} 人 ×${t.factor}`).join('，');
  return [
    entry(
      'army',
      'stat:state',
      '士气',
      `${MORALE.ratio} 倍尸群围攻 · 伤×${MORALE.dmg}`,
      `${MORALE.r} 米内醒着的僵尸多于 ${MORALE.minZombies} 只且超过友军的 ${MORALE.ratio} 倍时，士兵伤害 ×${MORALE.dmg}`,
    ),
    entry(
      'army',
      'brazier',
      '夜间瞄准',
      `无火光伤×${NIGHT_AIM.dark} · 英雄自带火把`,
      `夜里 ${COLD.warmR} 米内没有火光的士兵伤害 ×${NIGHT_AIM.dark}（英雄自带火把）`,
    ),
    entry(
      'army',
      'gold',
      '军费',
      `>${UPKEEP.tiers[0].over} 兵×${UPKEEP.tiers[0].factor} · >${UPKEEP.tiers[1].over} 兵×${UPKEEP.tiers[1].factor}`,
      `${UPKEEP.free} 名士兵以内金币收入不变，${tiers}（木材不受影响）`,
    ),
    entry(
      'army',
      'stat:rate',
      '士兵疲劳',
      `连射累疲劳 · 满额伤 −${FATIGUE.max * 100}%`,
      `每开一枪疲劳 +${FATIGUE.perShot}，不开枪每秒 −${FATIGUE.rest}，满疲劳时射击伤害 −${FATIGUE.max * 100}%（英雄不受影响）`,
    ),
    entry(
      'army',
      'hold',
      '负伤减速',
      `生命<${WOUNDED.below * 100}% 移速×${WOUNDED.spd}`,
      `生命低于 ${WOUNDED.below * 100}% 的士兵移速 ×${WOUNDED.spd}（英雄不受影响）`,
    ),
  ];
}

function hordeEntries(): RuleEntry[] {
  return [
    entry(
      'horde',
      'callWave',
      '噪音传播',
      `夜×${NOISE_CARRY.night} · 雨×${NOISE_CARRY.rain} · 雪×${NOISE_CARRY.snow}`,
      `噪音半径 夜晚 ×${NOISE_CARRY.night}，${per((w) => ` ×${NOISE_CARRY[w]}`)}`,
    ),
    entry(
      'horde',
      'zombie',
      '尸堆',
      `满 ${PILE.cap} 具移速 −${PILE.slow * 100}% · 火化助燃`,
      `新鲜尸体堆在 2 米格里最多算 ${PILE.cap} 具，满堆时压在上面的僵尸移速 −${PILE.slow * 100}%；火化一具尸体给格子加 ${PILE.fuel} 次火势`,
    ),
    entry(
      'horde',
      'arm:fort',
      '坍塌',
      `倒塌压伤 ${COLLAPSE.dmgPerHp * 100}% 血（${COLLAPSE.min}–${COLLAPSE.max}）`,
      `非城墙建筑（指挥中心除外）被摧毁时压伤周围单位，` +
        `伤害为建筑生命的 ${COLLAPSE.dmgPerHp * 100}%（最低 ${COLLAPSE.min}、最高 ${COLLAPSE.max}），` +
        `范围超出占地 ${COLLAPSE.perCell} 米`,
    ),
    entry(
      'horde',
      'atk:siege',
      '攻城僵尸',
      `第 ${RAM.from} 波起 · 血×${RAM.hp} · 拆木×${RAM.woodMul}`,
      `第 ${RAM.from} 波起 ${RAM.share * 100}% 的行尸是撞木僵尸，生命 ×${RAM.hp}、移速 ×${RAM.spd}，对木制建筑伤害 ×${RAM.woodMul}`,
    ),
    entry(
      'horde',
      'stat:splash',
      '胀尸',
      `第 ${BLOAT.from} 波起 · 死爆 ${BLOAT.r}m ${BLOAT.dmg} 魔伤`,
      `第 ${BLOAT.from} 波起 ${BLOAT.share * 100}% 的行尸是胀尸，死亡时爆裂，${BLOAT.r} 米内士兵受 ${BLOAT.dmg} 点魔法伤害`,
    ),
  ];
}

/** Structured rule cards for Settings → 机制. */
export function rulesHelpEntries(): RuleEntry[] {
  return [...envEntries(), ...fireEntries(), ...armyEntries(), ...hordeEntries()];
}

/** Flat lines carrying every live rule number (verified by rules-help.test.ts). */
export function rulesHelpLines(): string[] {
  return rulesHelpEntries().map((r) => `${r.name}：${r.detail}`);
}
