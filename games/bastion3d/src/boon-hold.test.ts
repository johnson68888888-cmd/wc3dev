// Decree 3-choice soft pause and its pick keys.
import { describe, expect, it } from 'vitest';
import { boonHold, boonKeyIndex, simSpeed } from './boon-hold.ts';
import { PREF_DEFAULTS } from './prefs.ts';

const live = { pref: true, offered: true, over: false, replay: false };

describe('decree 3-choice soft pause', () => {
  it('is on by default', () => {
    expect(PREF_DEFAULTS.pauseOnBoon).toBe(true);
  });
  it('holds the sim while an offer is up in a live game', () => {
    expect(boonHold(live)).toBe(true);
    expect(simSpeed(2, live)).toBe(0);
  });
  it('runs at the session speed with the pref off, no offer, a finished game or a replay', () => {
    for (const s of [
      { ...live, pref: false },
      { ...live, offered: false },
      { ...live, over: true },
      { ...live, replay: true },
    ]) {
      expect(boonHold(s)).toBe(false);
      expect(simSpeed(2, s)).toBe(2);
    }
  });
  it('picks cards with 1 / 2 / 3 on the digit row and numpad only', () => {
    expect(['Digit1', 'Digit2', 'Digit3', 'Numpad1', 'Numpad3'].map(boonKeyIndex)).toEqual([0, 1, 2, 0, 2]);
    expect(['Digit4', 'Digit0', 'KeyA', 'Numpad4'].map(boonKeyIndex)).toEqual([-1, -1, -1, -1]);
  });
});
