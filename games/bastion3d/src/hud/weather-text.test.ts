// Weather badge text: numbers come from the rule tables, the arrow follows the camera, cold shows with night snow.
import { expect, test } from 'vitest';
import { HEAL } from '../data/camp-heal.ts';
import { SLOPE } from '../data/game.ts';
import { COLD, WEATHER_SIM } from '../data/weather-sim.ts';
import { SNOW_RULE, WET_RULE } from '../data/wetness.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { G } from '../sim/game-state.ts';
import { isCold } from '../weather/warmth.ts';
import { coldTipLines, weatherTipLines, windArrowDeg, windName, windTipLines } from './weather-text.ts';

test('clear weather has no effects, rain / snow list their table numbers and wet slopes', () => {
  expect(weatherTipLines('clear')).toEqual(['无特殊影响']);
  const rain = weatherTipLines('rain').join('\n');
  expect(rain).toContain(`×${WEATHER_SIM.rain.fireSpread}`);
  expect(rain).toContain(`×${SLOPE.wet.rain.up}`);
  expect(rain).not.toContain('僵尸移速 ×1');
  const snow = weatherTipLines('snow').join('\n');
  expect(snow).toContain(`僵尸移速 ×${WEATHER_SIM.snow.zSpd}`);
  expect(weatherTipLines('fog').join('\n')).toContain(`×${WEATHER_SIM.fog.sight}`);
});

test('cold tip shows the zombie cold speed and warm radius from COLD', () => {
  const t = coldTipLines().join('\n');
  expect(t).toContain(`×${COLD.zSpd}`);
  expect(t).toContain(`${HEAL.r} 米`);
  expect(t).toContain(`${HEAL.calm} 米`);
  expect(t).toContain('不受寒冷和积雪减速');
});

test('snow depth slows unburnt zombies only, wet heat stacks and detection follows weather', () => {
  for (const w of ['rain', 'snow', 'fog'] as const) {
    const text = weatherTipLines(w).join('\n');
    expect(text).toContain(`僵尸发现士兵范围 ×${WEATHER_SIM[w].zSee}`);
    expect(text).not.toContain('士兵移速');
    if (w !== 'fog') expect(text).toContain(`湿透时再减少 ${WET_RULE.heat * 100}%`);
    if (w === 'snow') expect(text).toContain(`未燃烧的僵尸越慢，最多再减速 ${SNOW_RULE.slow * 100}%`);
  }
});

test('wind arrow: east wind seen from yaw 0 points right, yaw turns it with the camera', () => {
  expect(windArrowDeg(0, 0)).toBe(0);
  expect(windArrowDeg(Math.PI / 2, 0)).toBeCloseTo(90, 9);
  expect(windArrowDeg(Math.PI / 2, -Math.PI / 2)).toBeCloseTo(0, 9);
});

test('wind strength words rise with amp', () => {
  expect(windName(0)).toBe('微风');
  expect(windName(1)).toBe('烈风');
  expect(windTipLines(0.5)[0]).toContain('50%');
});

test('isCold: night on snow weather', () => {
  freshGame();
  G.map = { ...G.map, weather: 'snow' };
  G.night = true;
  expect(isCold()).toBe(true);
  G.night = false;
  expect(isCold()).toBe(false);
});
