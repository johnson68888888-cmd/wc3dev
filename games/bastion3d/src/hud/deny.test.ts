// Vitest: a deny sound repeats a reason only after HUD.errSoundMs; refusals flash short counters; codes read as text.
import { expect, test, vi } from 'vitest';
import { hintDismiss, hintShown, hintsNewGame, hintsReset } from '../app/hints.ts';
import { PREFS, setPref } from '../app/prefs.ts';
import { REASON } from '../data/text.ts';
import { HUD } from '../data/view.ts';
import { reasonKey, reasonText, why } from '../sim/reason.ts';

// env.ts reads location.hash and matchMedia (Node has neither)
vi.stubGlobal('location', { hash: '' });
vi.stubGlobal('matchMedia', () => ({ matches: false }));
const { denyDue, refuse, resFlash } = await import('./deny.ts');

test('denyDue: the same key is suppressed within the window and allowed after; other keys are independent', () => {
  expect(denyDue('t-a', 1000)).toBe(true);
  expect(denyDue('t-a', 1000 + HUD.errSoundMs - 1)).toBe(false);
  expect(denyDue('t-b', 1000 + HUD.errSoundMs - 1)).toBe(true);
  expect(denyDue('t-a', 1000 + HUD.errSoundMs)).toBe(true);
});

test('refuse flashes gold for noGold, both counters for noRes, neither for other reasons', () => {
  const at = { ...resFlash };
  refuse(why('noGold'));
  expect(resFlash).toEqual({ gold: at.gold + 1, wood: at.wood });
  refuse(why('noRes'));
  expect(resFlash).toEqual({ gold: at.gold + 2, wood: at.wood + 1 });
  refuse(why('queueFull'));
  expect(resFlash).toEqual({ gold: at.gold + 2, wood: at.wood + 1 });
});

test('a popCap refusal fires the popFull hint once, then never again', () => {
  setPref('hints', true);
  hintsReset();
  hintsNewGame();
  refuse(why('popCap'));
  expect(hintShown.value?.id).toBe('popFull');
  hintDismiss();
  refuse(why('popCap'));
  expect(hintShown.value).toBeNull();
  expect(PREFS.hintsSeen).toContain('popFull');
});

test('reason codes read as text with their arguments; every key has a text', () => {
  expect(reasonText(why('noRes'))).toBe(REASON.noRes);
  expect(reasonText(why('needLv', 5))).toBe('英雄需要 5 级');
  expect(reasonText('')).toBe('');
  expect(reasonKey(why('needLv', 5))).toBe('needLv');
  for (const t of Object.values(REASON)) expect(t.length).toBeGreaterThan(0);
});
