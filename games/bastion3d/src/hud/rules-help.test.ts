// Vitest: every line of the 机制说明 page carries the values of its rule data table.

import { expect, test } from 'vitest';
import { BLOAT } from '../data/bloat.ts';
import { BDEF } from '../data/buildings.ts';
import { HEAL } from '../data/camp-heal.ts';
import { COLLAPSE } from '../data/collapse.ts';
import { PILE } from '../data/corpse-pile.ts';
import { SPECIAL_STATS } from '../data/foe-stats.ts';
import { SLOPE } from '../data/game.ts';
import { LIGHTNING, LIGHTNING_RODS } from '../data/lightning.ts';
import { NIGHT } from '../data/night.ts';
import { NOISE_CARRY } from '../data/noise-carry.ts';
import { OIL } from '../data/oil.ts';
import { RAM } from '../data/ram.ts';
import { TECH_MAX } from '../data/research.ts';
import { RUNE_RULE } from '../data/runes.ts';
import { STREAK_WINDOW } from '../data/streak.ts';
import { COLD, WEATHER_SIM } from '../data/weather-sim.ts';
import { WELL } from '../data/well.ts';
import { BOSS_PHASE } from '../data/zombies.ts';
import { rulesHelpLines } from './rules-help.ts';

const WEATHERS = ['rain', 'snow', 'fog'] as const;
const line = (head: string): string => {
  const l = rulesHelpLines().find((x) => x.startsWith(head));
  if (!l) throw new Error(`no line ${head}`);
  return l;
};
const has = (head: string, vals: readonly (number | string)[]): void => {
  const l = line(head);
  for (const v of vals) expect(l, `${head}: ${v}`).toContain(String(v));
};

test('one line per rule', () => {
  expect(rulesHelpLines()).toHaveLength(21);
});
test('night, cold, camp heal', () => {
  has('夜晚', [NIGHT.dusk, NIGHT.len, NIGHT.spd, NIGHT.dmg, NIGHT.sight]);
  has('寒夜', [COLD.zSpd]);
  has('营地休整', [HEAL.r, HEAL.calm, HEAL.share * 100, HEAL.core * 100]);
});
test('noise carry, weather fire and speed', () => {
  has('噪音传播', [NOISE_CARRY.night, ...WEATHERS.map((w) => NOISE_CARRY[w])]);
  has(
    '天气·火势',
    WEATHERS.flatMap((w) => [WEATHER_SIM[w].fireSpread, WEATHER_SIM[w].fireBurn]),
  );
  has(
    '天气·行动',
    WEATHERS.flatMap((w) => [WEATHER_SIM[w].zSpd, WEATHER_SIM[w].sSpd]),
  );
});
test('collapse, slope, corpse pile', () => {
  has('坍塌', [COLLAPSE.dmgPerHp * 100, COLLAPSE.min, COLLAPSE.max, COLLAPSE.perCell]);
  has('坡度', [SLOPE.up, SLOPE.down, SLOPE.min, SLOPE.max, SLOPE.wet.rain.up, SLOPE.wet.snow.up]);
  has('尸堆', [PILE.cap, PILE.slow * 100, PILE.fuel]);
});
test('lightning, well, oil, ram, bloat', () => {
  has('雷击', [LIGHTNING.period, LIGHTNING.odds * 100, LIGHTNING.rodOdds * 100, LIGHTNING.rodDmg, LIGHTNING.tries]);
  has(
    '雷击',
    LIGHTNING_RODS.map((k) => BDEF[k].name),
  );
  has('水井', [WELL.r, WELL.cut, WELL.cool]);
  has('火油桶', [OIL.fuse, OIL.r, OIL.dmg]);
  has('攻城僵尸', [RAM.from, RAM.share * 100, SPECIAL_STATS.ram.hp, SPECIAL_STATS.ram.spd, RAM.woodMul]);
  has('胀尸', [BLOAT.from, BLOAT.share * 100, BLOAT.r, BLOAT.dmg]);
  has('野外神符', [RUNE_RULE.pickR, RUNE_RULE.buffDur]);
  has('科技升级', [TECH_MAX]);
  has('连杀狂热', [STREAK_WINDOW]);
  has('尸王三阶段', [BOSS_PHASE.p2Guards, BOSS_PHASE.novaR]);
  has('高地悬崖', ['+30%', '+25%']);
  has('渔港与伐木升级', ['17 米']);
});
