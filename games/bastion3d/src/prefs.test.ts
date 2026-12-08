// Preferences: stored values override the defaults, anything broken falls back to them.
import { expect, test } from 'vitest';
import { QUALITY } from './data/quality.ts';
import { lootBeamShown, PREF_DEFAULTS, parsePrefs, setPref } from './prefs.ts';

test('prefs parse over the defaults and survive broken storage', () => {
  expect(parsePrefs(null)).toEqual(PREF_DEFAULTS);
  expect(parsePrefs('{oops')).toEqual(PREF_DEFAULTS);
  expect(parsePrefs('7')).toEqual(PREF_DEFAULTS);
  expect(parsePrefs('{"dmgText":false,"critText":"no","x":1}')).toEqual({ ...PREF_DEFAULTS, dmgText: false });
  expect(parsePrefs('{"shake":false}').shake).toBe(false);
});

test('prefs keep only valid choices; the loot beam filter compares grades', () => {
  const raw = JSON.stringify({ gfx: 'low', hpBars: 'nope', lootMin: QUALITY.length, volFx: 0.5, volMaster: 2 });
  expect(parsePrefs(raw)).toEqual({ ...PREF_DEFAULTS, gfx: 'low', volFx: 0.5 });
  expect(parsePrefs('{"keys":{"move.0":"KeyJ"}}').keys).toEqual({ 'move.0': 'KeyJ' });
  expect(parsePrefs('{"keys":{"nope.0":"KeyJ"}}').keys).toEqual({});
  setPref('lootMin', 2);
  expect([0, 1, 2, 4].map(lootBeamShown)).toEqual([false, false, true, true]);
  setPref('lootMin', 0);
});
