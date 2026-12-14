// Message log: capped ring with game time, class and position; entries outlive the live line's fade.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { BINDING_DEFAULTS } from '../data/bindings.ts';
import { HUD } from '../data/view.ts';
import { G } from '../sim/game-state.ts';

// env.ts reads location.hash and matchMedia (Node has neither)
vi.stubGlobal('location', { hash: '' });
vi.stubGlobal('matchMedia', () => ({ matches: false }));
const { mmss } = await import('./format.ts');
const { logAt, msg, msgLogClear, msgLogSize } = await import('./state.ts');
const { toastClear, toasts } = await import('./toast.ts');

beforeEach(() => {
  vi.useFakeTimers();
  msgLogClear();
  toastClear();
});
afterEach(() => vi.useRealTimers());

const texts = (): string[] => Array.from({ length: msgLogSize() }, (_, i) => logAt(i).text);

test('the log caps at msgLogMax and drops the oldest', () => {
  for (let i = 0; i < HUD.msgLogMax + 7; i++) msg(`m${i}`, 'good');
  expect(msgLogSize()).toBe(HUD.msgLogMax);
  const t = texts();
  expect(t[0]).toBe('m7');
  expect(t[t.length - 1]).toBe(`m${HUD.msgLogMax + 6}`);
});

test('an entry keeps its class, game time and position', () => {
  G.time = 125;
  msg('基地遇袭', 'warn', { x: 3, z: -8 });
  const e = logAt(0);
  expect(e).toMatchObject({ text: '基地遇袭', cls: 'warn', t: 125, x: 3, z: -8 });
  expect(mmss(e.t)).toBe('2:05');
});

test('messages survive fading from the live line', () => {
  msg('金币不足', 'warn');
  expect(toasts.value.length).toBe(1);
  vi.advanceTimersByTime(HUD.toastTtlMs.warn + HUD.toastFadeMs + 5);
  expect(toasts.value.length).toBe(0);
  expect(texts()).toEqual(['金币不足']);
});

test('the log toggles on Enter by default', () => {
  expect(BINDING_DEFAULTS.msgLog).toContain('key:Enter');
});
