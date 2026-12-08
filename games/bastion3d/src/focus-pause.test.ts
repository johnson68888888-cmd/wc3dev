// Focus pause: only a running live game with the pref on pauses when the page loses focus.
import { expect, test } from 'vitest';
import { type FocusPauseState, shouldFocusPause } from './focus-pause.ts';
import { PREF_DEFAULTS } from './prefs.ts';

const running: FocusPauseState = { pref: true, started: true, replay: false, speed: 2 };

test('hidden or blurred while running pauses; the pref defaults on', () => {
  expect(PREF_DEFAULTS.pauseOnBlur).toBe(true);
  expect(shouldFocusPause(running)).toBe(true);
});

test('already paused, pref off, replay or no game: no-op', () => {
  expect(shouldFocusPause({ ...running, speed: 0 })).toBe(false);
  expect(shouldFocusPause({ ...running, pref: false })).toBe(false);
  expect(shouldFocusPause({ ...running, replay: true })).toBe(false);
  expect(shouldFocusPause({ ...running, started: false })).toBe(false);
});
