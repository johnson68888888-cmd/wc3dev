// Vitest: every line of the 机制说明 page carries the values of its rule data table.
import { expect, test } from 'vitest';
import { COLLAPSE } from '../data/collapse.ts';
import { SLOPE } from '../data/game.ts';
import { HEAT_HURT } from '../data/heat-hurt.ts';
import { MORALE } from '../data/morale.ts';
import { NIGHT } from '../data/night.ts';
import { NIGHT_AIM } from '../data/night-aim.ts';
import { NOISE_CARRY } from '../data/noise-carry.ts';
import { SMOKE_CHOKE } from '../data/smoke-choke.ts';
import { UPKEEP } from '../data/upkeep.ts';
import { COLD, WEATHER_SIM } from '../data/weather-sim.ts';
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
  expect(rulesHelpLines()).toHaveLength(12);
});
test('night, cold, morale, night aim', () => {
  has('夜晚', [NIGHT.dusk, NIGHT.len, NIGHT.spd, NIGHT.dmg, NIGHT.sight]);
  has('寒夜', [COLD.spd, COLD.warmR]);
  has('士气', [MORALE.r, MORALE.minZombies, MORALE.ratio, MORALE.dmg]);
  has('夜间瞄准', [NIGHT_AIM.dark, COLD.warmR]);
});
test('upkeep, noise carry', () => {
  has('军费', [UPKEEP.free, ...UPKEEP.tiers.flatMap((t) => [t.over, t.factor])]);
  has('噪音传播', [NOISE_CARRY.night, ...WEATHERS.map((w) => NOISE_CARRY[w])]);
});
test('weather fire and speed', () => {
  has(
    '天气·火势',
    WEATHERS.flatMap((w) => [WEATHER_SIM[w].fireSpread, WEATHER_SIM[w].fireBurn]),
  );
  has(
    '天气·行动',
    WEATHERS.flatMap((w) => [WEATHER_SIM[w].zSpd, WEATHER_SIM[w].sSpd]),
  );
});
test('collapse, heat hurt, slope', () => {
  has('坍塌', [COLLAPSE.dmgPerHp * 100, COLLAPSE.min, COLLAPSE.max, COLLAPSE.perCell]);
  has('热辐射', [HEAT_HURT.dps]);
  has('浓烟', [SMOKE_CHOKE.dps]);
  has('坡度', [SLOPE.up, SLOPE.down, SLOPE.min, SLOPE.max, SLOPE.wet.rain.up, SLOPE.wet.snow.up]);
});
