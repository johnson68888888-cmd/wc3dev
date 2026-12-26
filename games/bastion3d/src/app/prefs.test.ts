// Preferences: stored values override the defaults, anything broken falls back to them.
import { expect, test } from 'vitest';
import { DEFAULT_MAP } from '../data/map.ts';
import { PALETTE_MODES } from '../data/palette.ts';
import { QUALITY } from '../data/quality.ts';
import { CAM_SPEEDS, UI_SCALES, WEATHER_DENSITY } from '../data/settings.ts';
import { CAMERA } from '../data/view.ts';
import { bestKey, bestScore, lootShown, PREF_DEFAULTS, PREFS, parsePrefs, recordBest, setPref } from './prefs.ts';

test('prefs parse over the defaults and survive broken storage', () => {
  expect(parsePrefs(null)).toEqual(PREF_DEFAULTS);
  expect(parsePrefs('{oops')).toEqual(PREF_DEFAULTS);
  expect(parsePrefs('7')).toEqual(PREF_DEFAULTS);
  expect(parsePrefs('{"dmgText":false,"critText":"no","x":1}')).toEqual({ ...PREF_DEFAULTS, dmgText: false });
  expect(parsePrefs('{"shake":false}').shake).toBe(false);
  expect(PREF_DEFAULTS.lockMouse).toBe(false);
});

test('camera defaults respect the zoom limit in storage and on edits', () => {
  const low = CAMERA.minDist + 1;
  expect(parsePrefs(JSON.stringify({ camDefault: CAMERA.maxDist, camMax: low })).camDefault).toBe(low);
  expect(parsePrefs(JSON.stringify({ camDefault: low + 0.5, camMax: CAMERA.maxDist + 1 }))).toEqual(PREF_DEFAULTS);
  setPref('camMax', low);
  expect(PREFS.camDefault).toBe(low);
  setPref('camMax', PREF_DEFAULTS.camMax);
  setPref('camDefault', PREF_DEFAULTS.camDefault);
});

test('prefs keep only valid choices; the loot beam filter compares grades', () => {
  const raw = JSON.stringify({ gfx: 'low', hpBars: 'nope', lootMin: QUALITY.length, volFx: 0.5, volMaster: 2 });
  expect(parsePrefs(raw)).toEqual({ ...PREF_DEFAULTS, gfx: 'low', volFx: 0.5 });
  expect(parsePrefs('{"keys":{"move.0":"KeyJ"}}').keys).toEqual({ 'move.0': 'KeyJ' });
  expect(parsePrefs('{"keys":{"nope.0":"KeyJ"}}').keys).toEqual({});
  setPref('lootMin', 2);
  expect([0, 1, 2, 4].map((q) => lootShown(q))).toEqual([false, false, true, true]);
  expect(lootShown(0, true)).toBe(true);
  setPref('lootMin', 0);
});

test('HUD scale and camera speed keep only listed choices; anything else falls back to the default', () => {
  const ui = UI_SCALES[UI_SCALES.length - 1].key;
  const cam = CAM_SPEEDS[0].key;
  expect(parsePrefs(JSON.stringify({ uiScale: ui, camSpeed: cam }))).toEqual({
    ...PREF_DEFAULTS,
    uiScale: ui,
    camSpeed: cam,
  });
  for (const bad of [0.9, '1.25', null, -1, 99])
    expect(parsePrefs(JSON.stringify({ uiScale: bad, camSpeed: bad }))).toEqual(PREF_DEFAULTS);
  expect(PREF_DEFAULTS.uiScale).toBe(1);
  setPref('camSpeed', cam);
  expect(PREFS.camSpeed).toBe(cam);
  setPref('camSpeed', PREF_DEFAULTS.camSpeed);
});

test('colour-vision palette: listed modes persist, anything else falls back to off', () => {
  expect(PREF_DEFAULTS.palette).toBe('off');
  for (const m of PALETTE_MODES) expect(parsePrefs(JSON.stringify({ palette: m.key })).palette).toBe(m.key);
  for (const bad of ['red', 1, null, true]) expect(parsePrefs(JSON.stringify({ palette: bad }))).toEqual(PREF_DEFAULTS);
  setPref('palette', PALETTE_MODES[1].key);
  expect(PREFS.palette).toBe(PALETTE_MODES[1].key);
  setPref('palette', PREF_DEFAULTS.palette);
});

test('best scores: valid ones load, bad ones drop; recordBest keeps the higher score per map + difficulty', () => {
  expect(parsePrefs('{"best":{"1.medium.none.flat.temperate.1":80}}').best).toEqual({
    '1.medium.none.flat.temperate.1': 80,
  });
  expect(parsePrefs('{"best":{"a b":80}}').best).toEqual({});
  expect(parsePrefs('{"best":{"a":101}}').best).toEqual({});
  expect(parsePrefs('{"best":{"a":5.5}}').best).toEqual({});
  const m = DEFAULT_MAP;
  expect(bestScore(m, 1)).toBe(-1);
  expect(recordBest(m, 1, 50)).toBe(true);
  expect(recordBest(m, 1, 50)).toBe(false);
  expect(recordBest(m, 1, 40)).toBe(false);
  expect(recordBest(m, 1, 70)).toBe(true);
  expect([bestScore(m, 1), bestScore(m, 1.5), bestScore({ ...m, weather: 'rain' }, 1)]).toEqual([70, -1, 70]);
  expect(bestScore({ ...m, seed: m.seed + 1 }, 1)).toBe(-1);
  for (let k = 0; k < 120; k++) recordBest(m, 1 + k, 10);
  expect(Object.keys(PREFS.best).length).toBe(100);
  expect(bestKey(m, 1) in PREFS.best).toBe(false);
  setPref('best', {});
});

test('weather density defaults to the full fall and keeps only listed tiers', () => {
  expect(PREF_DEFAULTS.weatherDensity).toBe(1);
  const tier = WEATHER_DENSITY[1].key;
  expect(parsePrefs(JSON.stringify({ weatherDensity: tier })).weatherDensity).toBe(tier);
  for (const bad of [0.5, '1', null, -1, 2])
    expect(parsePrefs(JSON.stringify({ weatherDensity: bad }))).toEqual(PREF_DEFAULTS);
});

test('launcher map and difficulty prefs persist valid values and reject unknown choices', () => {
  const raw = JSON.stringify({
    lobbyDiff: 1.5,
    lobbyMap: { seed: 42, size: 'giant', spawn: 'edge', trees: 'lush', water: 'sea', fog: 'off' },
  });
  const parsed = parsePrefs(raw);
  expect(parsed.lobbyDiff).toBe(1.5);
  expect(parsed.lobbyMap).toMatchObject({
    seed: 42,
    size: 'giant',
    spawn: 'edge',
    trees: 'lush',
    water: 'sea',
    fog: 'off',
  });
  const capped = parsePrefs(JSON.stringify({ lobbyMap: { seed: 11808, size: 'epic', trees: 'lush' } }));
  expect(capped.lobbyMap).toMatchObject({ seed: 11808, size: 'vast', trees: 'lush' });
  const bad = parsePrefs(JSON.stringify({ lobbyDiff: 99, lobbyMap: { seed: -5, size: 'mega', spawn: 'sky' } }));
  expect(bad.lobbyDiff).toBe(PREF_DEFAULTS.lobbyDiff);
  expect(bad.lobbyMap).toEqual(PREF_DEFAULTS.lobbyMap);
});

test('the remembered custom map is a map without a campaign front', () => {
  const custom = { ...PREF_DEFAULTS.lobbyMap, seed: 31, relief: 'ridge' } as const;
  expect(parsePrefs(JSON.stringify({ lobbyCustom: custom })).lobbyCustom).toEqual(custom);
  expect(parsePrefs(JSON.stringify({ lobbyCustom: { ...custom, start: 1 } })).lobbyCustom).not.toHaveProperty('start');
  expect(parsePrefs(JSON.stringify({ lobbyCustom: 7 })).lobbyCustom).toEqual(PREF_DEFAULTS.lobbyCustom);
});

test('voice language defaults to English and accepts only listed voice languages', () => {
  expect(PREF_DEFAULTS.voiceLang).toBe('en');
  for (const ok of ['auto', 'zh', 'en']) expect(parsePrefs(JSON.stringify({ voiceLang: ok })).voiceLang).toBe(ok);
  for (const bad of ['ja', 1, null, true, ''])
    expect(parsePrefs(JSON.stringify({ voiceLang: bad }))).toEqual(PREF_DEFAULTS);
});
