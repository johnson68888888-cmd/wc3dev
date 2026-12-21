// Top-bar weather badge text: weather name / glyph, wind arrow angle and strength words, tip lines from the rule
// tables.

import { HEAL } from '../data/camp-heal.ts';
import { SLOPE } from '../data/game.ts';
import type { MapSpec } from '../data/map.ts';
import { COLD, WEATHER_SIM } from '../data/weather-sim.ts';
import { SNOW_RULE, WET_RULE } from '../data/wetness.ts';
import { t } from '../i18n/t.ts';
import { pctOf } from './format.ts';

type Weather = MapSpec['weather'];

export const WEATHER_NAME = { clear: t`晴`, rain: t`雨`, snow: t`雪`, fog: t`雾` } as const satisfies Record<
  Weather,
  string
>;
export const WEATHER_GLYPH = {
  clear: '☀',
  rain: '🌧',
  snow: '❄',
  fog: '🌫',
} as const satisfies Record<Weather, string>;

/** Wind strength bands: amp below `at` reads `name`. */
const BANDS = [
  { at: 0.2, name: t`微风` },
  { at: 0.45, name: t`和风` },
  { at: 0.7, name: t`强风` },
  { at: 1.01, name: t`烈风` },
] as const;

/** CSS rotation (deg) of a right-pointing arrow so it shows the wind direction `dir` (rad, x = cos, z = sin) on a
 *  screen whose camera sits at yaw `yaw` (camera.ts: offset (sin yaw, cos yaw)). */
export const windArrowDeg = (dir: number, yaw: number): number => (((dir + yaw) * 180) / Math.PI) % 360;

/** Index into BANDS of strength `amp`. */
export function windBand(amp: number): number {
  for (let i = 0; i < BANDS.length; i++) if (amp < BANDS[i].at) return i;
  return BANDS.length - 1;
}

export const windBandName = (band: number): string => BANDS[band].name;

export const windName = (amp: number): string => BANDS[windBand(amp)].name;

const times = (x: number): string => `×${x}`;

/** Tip lines of the wind: strength and what it does to fire. */
export function windTipLines(amp: number): string[] {
  return [t`${windName(amp)}（强度 ${pctOf(amp)}）`, t`箭头指向风吹去的方向：火顺风蔓延更快，逆风更慢`];
}

/** Tip lines of the weather: every non-neutral rule from WEATHER_SIM / SLOPE. */
export function weatherTipLines(w: Weather): string[] {
  const s = WEATHER_SIM[w];
  const out: string[] = [];
  if (s.zSpd !== 1) out.push(t`僵尸移速 ${times(s.zSpd)}`);
  if (s.sSpd !== 1) out.push(t`士兵移速 ${times(s.sSpd)}`);
  if (s.sight !== 1) out.push(t`我方索敌范围 ${times(s.sight)}`);
  if (s.zSee !== 1) out.push(t`僵尸发现士兵范围 ${times(s.zSee)}`);
  if (w === 'snow') out.push(t`积雪越深，未燃烧的僵尸越慢，最多再减速 ${pctOf(SNOW_RULE.slow)}`);
  if (s.fireSpread !== 1) out.push(t`火势蔓延概率 ${times(s.fireSpread)}`);
  if (s.fireBurn !== 1) out.push(t`树木燃烧时间 ${times(s.fireBurn)}`);
  if (s.fireHeat !== 1) out.push(t`建筑受热 ${times(s.fireHeat)}`);
  if (w === 'rain' || w === 'snow') {
    out.push(t`潮湿降低建筑受热，湿透时再减少 ${pctOf(WET_RULE.heat)}`);
    const k = SLOPE.wet[w];
    out.push(t`地面湿滑：上坡减速 ${times(k.up)}，下坡加速 ${times(k.down)}`);
  }
  if (!out.length) out.push(t`无特殊影响`);
  return out;
}

/** Tip lines of the cold mark. */
export const coldTipLines = (): string[] => [
  t`寒夜：未燃烧的僵尸移速 ${times(COLD.zSpd)}`,
  t`我方不受寒冷和积雪减速`,
  t`${HEAL.calm} 米内无僵尸时，士兵在己方火光建筑或水井 ${HEAL.r} 米内回血`,
];
