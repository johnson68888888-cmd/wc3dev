// Esc menu 机制说明 page: one line per rule, every number read from the rule data tables.
import { COLLAPSE } from '../data/collapse.ts';
import { SLOPE } from '../data/game.ts';
import { HEAT_HURT } from '../data/heat-hurt.ts';
import type { MapSpec } from '../data/map.ts';
import { MORALE } from '../data/morale.ts';
import { NIGHT } from '../data/night.ts';
import { NIGHT_AIM } from '../data/night-aim.ts';
import { NOISE_CARRY } from '../data/noise-carry.ts';
import { SMOKE_CHOKE } from '../data/smoke-choke.ts';
import { UPKEEP } from '../data/upkeep.ts';
import { COLD, WEATHER_SIM } from '../data/weather-sim.ts';
import { WEATHER_NAME } from './weather-text.ts';

type Weather = Exclude<MapSpec['weather'], 'clear'>;
const WEATHERS = ['rain', 'snow', 'fog'] as const satisfies readonly Weather[];

const per = (f: (w: Weather) => string): string => WEATHERS.map((w) => `${WEATHER_NAME[w]}${f(w)}`).join('、');

/** One line per rule (night, cold, morale, night aim, upkeep, noise carry, weather fire / speed, collapse, heat hurt,
 *  smoke choke, slope). */
export function rulesHelpLines(): string[] {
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
      `坍塌：非静默建筑被摧毁时压伤周围单位，伤害为建筑生命的 ${COLLAPSE.dmgPerHp * 100}%`,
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
