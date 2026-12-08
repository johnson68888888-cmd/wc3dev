// Toast queue: cap, merge counter, severity ttl, real-time expiry; msg() feeds both the toast and the log.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { HUD } from '../data/view.ts';

// env.ts reads location.hash and matchMedia (Node has neither)
vi.stubGlobal('location', { hash: '' });
vi.stubGlobal('matchMedia', () => ({ matches: false }));
const { addToast, isFading, nextChangeMs, pruneToasts, toast, toastClear, toasts, ttlMs } = await import('./toast.ts');
const { logAt, msg, msgLogClear, msgLogSize } = await import('./state.ts');
const { REASON } = await import('../data/text.ts');

const texts = (): string[] => toasts.value.map((t) => t.text);

beforeEach(() => {
  vi.useFakeTimers();
  msgLogClear();
  toastClear();
});
afterEach(() => vi.useRealTimers());

test('at most toastMax visible, the oldest dropped', () => {
  let l = addToast([], 't0', '', 0, 0);
  for (let i = 1; i < HUD.toastMax + 2; i++) l = addToast(l, `t${i}`, '', 0, i);
  expect(l.length).toBe(HUD.toastMax);
  expect(l[0].text).toBe('t2');
});

test('identical text merges into a counter and restarts its ttl', () => {
  let l = addToast([], REASON.noGold, 'warn', 0, 0);
  l = addToast(l, REASON.noGold, 'warn', 1000, 1);
  l = addToast(l, REASON.noGold, 'warn', 2000, 2);
  expect(l).toHaveLength(1);
  expect(l[0]).toMatchObject({ id: 0, count: 3, until: 2000 + ttlMs('warn') });
});

test('ttl follows severity and an unknown class counts as info', () => {
  expect(ttlMs('bad')).toBe(HUD.toastTtlMs.bad);
  expect(ttlMs('warn')).toBeGreaterThan(ttlMs('good'));
  expect(ttlMs('weird')).toBe(HUD.toastTtlMs.info);
});

test('a toast fades at its ttl and is gone toastFadeMs later', () => {
  const l = addToast([], 'x', 'good', 100, 0);
  const t = l[0];
  expect(isFading(t, t.until - 1)).toBe(false);
  expect(isFading(t, t.until)).toBe(true);
  expect(pruneToasts(l, t.until + HUD.toastFadeMs - 1)).toBe(l);
  expect(pruneToasts(l, t.until + HUD.toastFadeMs)).toEqual([]);
  expect(nextChangeMs(l, 100)).toBe(ttlMs('good'));
  expect(nextChangeMs(l, t.until)).toBe(HUD.toastFadeMs);
  expect(nextChangeMs([], 0)).toBe(-1);
});

test('the store expires toasts by the clock while the game is paused', () => {
  toast('已暂停');
  toast('已暂停');
  expect(toasts.value.map((t) => t.count)).toEqual([2]);
  vi.advanceTimersByTime(ttlMs('') + 10);
  expect(isFading(toasts.value[0], performance.now())).toBe(true);
  vi.advanceTimersByTime(HUD.toastFadeMs + 10);
  expect(toasts.value).toEqual([]);
});

test('msg() toasts and logs; the log keeps what the toast cap dropped', () => {
  for (let i = 0; i < HUD.toastMax + 2; i++) msg(`m${i}`, 'good');
  expect(toasts.value).toHaveLength(HUD.toastMax);
  expect(texts()[0]).toBe('m2');
  expect(msgLogSize()).toBe(HUD.toastMax + 2);
  expect(logAt(0).text).toBe('m0');
});

test('a repeated refusal is one toast with a counter but two log lines', () => {
  msg(REASON.noGold, 'warn');
  msg(REASON.noGold, 'warn');
  expect(toasts.value).toHaveLength(1);
  expect(toasts.value[0].count).toBe(2);
  expect(msgLogSize()).toBe(2);
});
