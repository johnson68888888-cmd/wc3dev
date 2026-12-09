// Esc menu 机制说明 page: one line per rule, every number read from the rule data tables.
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
import { WEATHER_NAME } from './weather-text.ts';

type Weather = Exclude<MapSpec['weather'], 'clear'>;
const WEATHERS = ['rain', 'snow', 'fog'] as const satisfies readonly Weather[];

const per = (f: (w: Weather) => string): string => WEATHERS.map((w) => `${WEATHER_NAME[w]}${f(w)}`).join('、');

/** One line per rule: the night / weather / terrain rules, then the unit and building rules. */
export function rulesHelpLines(): string[] {
  return [...envLines(), ...unitLines()];
}

function envLines(): string[] {
  const tiers = UPKEEP.tiers.map((t) => `超过 ${t.over} 人 ×${t.factor}`).join('，');
  const wet = SLOPE.wet;
  return [
    [
      `夜晚：每波前 ${NIGHT.dusk} 秒入夜，开波后 ${NIGHT.len} 秒天亮；`,
      `夜里僵尸移速 ×${NIGHT.spd}、伤害 ×${NIGHT.dmg}，我方索敌范围 ×${NIGHT.sight}`,
    ].join(''),
    `寒夜：雪地或下雪的夜里士兵移速 ×${COLD.spd}，靠近火焰或点亮的建筑（${COLD.warmR} 米内）不受影响`,
    [
      `士气：${MORALE.r} 米内醒着的僵尸多于 ${MORALE.minZombies} 只`,
      `且超过友军的 ${MORALE.ratio} 倍时，士兵伤害 ×${MORALE.dmg}`,
    ].join(''),
    `夜间瞄准：夜里 ${COLD.warmR} 米内没有火光的士兵伤害 ×${NIGHT_AIM.dark}（英雄自带火把）`,
    `军费：${UPKEEP.free} 名士兵以内金币收入不变，${tiers}（木材不受影响）`,
    `噪音传播：噪音半径 夜晚 ×${NOISE_CARRY.night}，${per((w) => ` ×${NOISE_CARRY[w]}`)}`,
    [
      `天气·火势：蔓延概率 ${per((w) => ` ×${WEATHER_SIM[w].fireSpread}`)}；`,
      `树木燃烧时间 ${per((w) => ` ×${WEATHER_SIM[w].fireBurn}`)}`,
    ].join(''),
    [
      `天气·行动：僵尸移速 ${per((w) => ` ×${WEATHER_SIM[w].zSpd}`)}；`,
      `士兵移速 ${per((w) => ` ×${WEATHER_SIM[w].sSpd}`)}`,
    ].join(''),
    [
      `坍塌：非城墙建筑（指挥中心除外）被摧毁时压伤周围单位，伤害为建筑生命的 ${COLLAPSE.dmgPerHp * 100}%`,
      `（最低 ${COLLAPSE.min}、最高 ${COLLAPSE.max}），范围超出占地 ${COLLAPSE.perCell} 米`,
    ].join(''),
    `热辐射：站在燃烧的树或建筑旁的士兵每秒受 ${HEAT_HURT.dps} 点伤害`,
    `浓烟：站在烟团里的士兵每秒受 ${SMOKE_CHOKE.dps} 点伤害（英雄不受影响）`,
    [
      `坡度：上坡每单位坡度减速 ${SLOPE.up}、下坡加速 ${SLOPE.down}，速度倍率限 ${SLOPE.min}～${SLOPE.max}；`,
      `雨天上坡减速 ×${wet.rain.up}，雪地 ×${wet.snow.up}`,
    ].join(''),
  ];
}

function unitLines(): string[] {
  return [
    `尸堆：新鲜尸体堆在 2 米格里最多算 ${PILE.cap} 具，满堆时压在上面的僵尸移速 −${PILE.slow * 100}%；火化一具尸体给格子加 ${PILE.fuel} 次火势`,
    `泥泞：地面湿透时，雪地以外的行走单位移速 −${MUD.slow * 100}%`,
    `士兵疲劳：每开一枪疲劳 +${FATIGUE.perShot}，不开枪每秒 −${FATIGUE.rest}，满疲劳时射击伤害 −${FATIGUE.max * 100}%（英雄不受影响）`,
    `负伤减速：生命低于 ${WOUNDED.below * 100}% 的士兵移速 ×${WOUNDED.spd}（英雄不受影响）`,
    [
      `雷击：雨天每 ${LIGHTNING.period} 秒有 ${LIGHTNING.odds * 100}% 概率落雷；`,
      `有建好的避雷建筑（${LIGHTNING_RODS.map((k) => BDEF[k].name).join('、')}）时 ${LIGHTNING.rodOdds * 100}% 劈中最高的一座，`,
      `造成 ${LIGHTNING.rodDmg} 点伤害并点燃相邻的树；否则随机取 ${LIGHTNING.tries} 格，点燃地势最高的树`,
    ].join(''),
    `水井：建好的水井每个火势节拍给 ${WELL.r} 米内燃烧的树和地面减 ${WELL.cut} 次火势，并让范围内可燃建筑每秒降温 ${WELL.cool}`,
    `火油桶：着火后 ${OIL.fuse} 秒爆炸，${OIL.r} 米内僵尸受 ${OIL.dmg} 点魔法伤害并燃烧，士兵受友伤，空地起火、可燃建筑着火`,
    `攻城僵尸：第 ${RAM.from} 波起 ${RAM.share * 100}% 的行尸是撞木僵尸，生命 ×${RAM.hp}、移速 ×${RAM.spd}，对木制建筑伤害 ×${RAM.woodMul}`,
    `胀尸：第 ${BLOAT.from} 波起 ${BLOAT.share * 100}% 的行尸是胀尸，死亡时爆裂，${BLOAT.r} 米内士兵受 ${BLOAT.dmg} 点魔法伤害`,
  ];
}
