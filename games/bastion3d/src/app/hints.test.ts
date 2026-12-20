// First-time hints: each fires once, honours the off toggle and the persisted seen-set, queues one at a time.
import { beforeEach, expect, test } from 'vitest';
import { HINT_TUNE, HINTS } from '../data/hints.ts';
import { freshGame, toLevel, withHero } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import { E, EV } from '../sim/events.ts';
import { HUMAN } from '../sim/faction.ts';
import { wallet } from '../sim/game-state.ts';
import { hintDismiss, hintFire, hintShown, hintsNewGame, hintsReset, hintsScan, hintsStep } from './hints.ts';
import { PREF_DEFAULTS, PREFS, parsePrefs, setPref } from './prefs.ts';

const emit = (kind: number): void => {
  EV.clear();
  EV.emit(kind);
  hintsScan();
  EV.clear();
};
/** ids shown so far, dismissing as it goes */
const drain = (): string[] => {
  const out: string[] = [];
  while (hintShown.value) {
    out.push(hintShown.value.id);
    hintDismiss();
  }
  return out;
};

beforeEach(() => {
  setPref('hints', true);
  hintsReset();
  hintsNewGame();
  freshGame();
});

test('hint table: unique ids, every trigger key has exactly one hint', () => {
  expect(new Set(HINTS.map((h) => h.id)).size).toBe(HINTS.length);
  expect(new Set(HINTS.map((h) => h.on)).size).toBe(HINTS.length);
});

test('each event trigger shows its hint once', () => {
  const cases: [number, string][] = [
    [E.placed, 'placed'],
    [E.waveWarn, 'waveWarn'],
    [E.itemDrop, 'itemDrop'],
    [E.nightFall, 'night'],
    [E.heroFell, 'heroFell'],
    [E.champion, 'champion'],
  ];
  for (const [kind, id] of cases) {
    emit(kind);
    expect(hintShown.value?.id).toBe(id);
    hintDismiss();
    emit(kind);
    expect(hintShown.value).toBeNull();
    expect(PREFS.hintsSeen).toContain(id);
  }
});

test('hero level-up hints only while skill points are unspent', () => {
  withHero();
  toLevel(2);
  command({ t: 'learn', skill: 'pierce' });
  command({ t: 'learn', skill: 'aura' });
  emit(E.heroLevel);
  expect(hintShown.value).toBeNull();
  toLevel(3);
  emit(E.heroLevel);
  expect(hintShown.value?.id).toBe('skillPoints');
});

test('low gold hints after it stays low long enough, not when it recovers', () => {
  wallet(HUMAN).gold = HINT_TUNE.lowGold - 1;
  hintsStep(HINT_TUNE.lowGoldS / 2);
  wallet(HUMAN).gold = HINT_TUNE.lowGold;
  hintsStep(HINT_TUNE.lowGoldS);
  expect(hintShown.value).toBeNull();
  wallet(HUMAN).gold = HINT_TUNE.lowGold - 1;
  hintsStep(HINT_TUNE.lowGoldS);
  expect(hintShown.value?.id).toBe('lowGold');
});

test('the assault dismisses an old countdown without losing the next hint', () => {
  emit(E.waveWarn);
  emit(E.placed);
  emit(E.waveStart);
  expect(hintShown.value?.id).toBe('placed');
});

test('one callout at a time: others wait; a callout times out on its own', () => {
  emit(E.placed);
  emit(E.waveWarn);
  expect(hintShown.value?.id).toBe('placed');
  hintsStep(HINT_TUNE.showS);
  expect(hintShown.value?.id).toBe('waveWarn');
  hintsStep(HINT_TUNE.showS);
  expect(hintShown.value).toBeNull();
});

test('the off toggle marks nothing; the seen-set persists through parsePrefs; reset clears it', () => {
  setPref('hints', false);
  emit(E.placed);
  expect(hintShown.value).toBeNull();
  expect(PREFS.hintsSeen).toEqual([]);
  setPref('hints', true);
  emit(E.placed);
  expect(drain()).toEqual(['placed']);
  const stored = JSON.stringify(PREFS);
  expect(parsePrefs(stored).hintsSeen).toEqual(['placed']);
  expect(parsePrefs(stored).hints).toBe(true);
  expect(parsePrefs('{"hintsSeen":["placed","nope"],"hints":"x"}')).toEqual(PREF_DEFAULTS);
  hintFire('placed');
  expect(hintShown.value).toBeNull();
  hintsReset();
  hintFire('placed');
  expect(hintShown.value?.id).toBe('placed');
});
