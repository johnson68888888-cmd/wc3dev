// @vitest-environment happy-dom
// Tooltip timing: a mouse hover shows the tip only after the delay; touch and pen never show it.
import { h, render } from 'preact';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { HUD } from '../data/view.ts';
import { tip } from './state.ts';
import { hideTip, Tooltip, tipHandlers } from './tooltip.tsx';

const clicks = vi.fn();
let btn: HTMLButtonElement;

beforeEach(() => {
  vi.useFakeTimers();
  const root = document.createElement('div');
  document.body.append(root);
  const handlers = tipHandlers(() => ({ rich: { title: '暂停', hotkey: 'P' } }));
  render([h(Tooltip, null), h('button', { id: 'b', onClick: clicks, ...handlers }, '暂停')], root);
  btn = root.querySelector('#b') as HTMLButtonElement;
});
afterEach(() => {
  hideTip();
  vi.advanceTimersByTime(HUD.tipWarmMs);
  vi.useRealTimers();
  clicks.mockClear();
});

const ptr = (type: string, pointerType: string): boolean =>
  btn.dispatchEvent(new PointerEvent(type, { pointerType, bubbles: type !== 'pointerenter' }));

test('a mouse hover shows the tip after the delay, not before', () => {
  ptr('pointerenter', 'mouse');
  vi.advanceTimersByTime(HUD.tipDelayMs - 1);
  expect(tip.value).toBeNull();
  vi.advanceTimersByTime(1);
  expect(tip.value?.rich?.title).toBe('暂停');
  ptr('pointerleave', 'mouse');
  expect(tip.value).toBeNull();
});

test('touch shows no tip and its click presses the button', () => {
  ptr('pointerenter', 'touch');
  vi.advanceTimersByTime(HUD.tipDelayMs);
  expect(tip.value).toBeNull();
  btn.click();
  expect(clicks).toHaveBeenCalledTimes(1);
});
