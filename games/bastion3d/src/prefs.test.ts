// Preferences: stored values override the defaults, anything broken falls back to them.
import { expect, test } from 'vitest';
import { PREF_DEFAULTS, parsePrefs } from './prefs.ts';

test('prefs parse over the defaults and survive broken storage', () => {
  expect(parsePrefs(null)).toEqual(PREF_DEFAULTS);
  expect(parsePrefs('{oops')).toEqual(PREF_DEFAULTS);
  expect(parsePrefs('7')).toEqual(PREF_DEFAULTS);
  expect(parsePrefs('{"dmgText":false,"critText":"no","x":1}')).toEqual({ ...PREF_DEFAULTS, dmgText: false });
});
