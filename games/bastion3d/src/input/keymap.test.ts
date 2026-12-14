// Key rebinding: free keys move, taken keys swap, fixed keys refuse, stored keys apply only when they do not clash.
import { afterEach, expect, test } from 'vitest';
import { PREFS } from '../app/prefs.ts';
import { KEY_SLOTS, type KeySlot } from '../data/settings.ts';
import { hotkey } from '../hud/hotkeys.ts';
import { applyKeys, BINDINGS, keyOwner, rebindKey, resetKeys, slotCode } from './keymap.ts';

const slot = (action: string, n = 0): KeySlot => KEY_SLOTS.find((s) => s.action === action && s.n === n) as KeySlot;
afterEach(resetKeys);

test('item slot keys rebind with conflict checks', () => {
  const [a, b] = [slot('item', 0), slot('item', 1)];
  expect(KEY_SLOTS.filter((s) => s.action === 'item')).toHaveLength(BINDINGS.item.length);
  const bCode = slotCode(b);
  expect(rebindKey(a, bCode)).toBe(b);
  expect(BINDINGS.item.slice(0, 2)).toEqual([`key:${bCode}`, 'key:Numpad7']);
  expect(rebindKey(a, 'Digit1')).toBe('fixed');
});

test('a free key moves the slot, and hotkey hints follow', () => {
  expect(keyOwner('KeyJ')).toBe(null);
  expect(rebindKey(slot('move'), 'KeyJ')).toBe(null);
  expect([hotkey('move'), PREFS.keys]).toEqual(['J', { 'move.0': 'KeyJ' }]);
  expect(BINDINGS.move).toEqual(['key:KeyJ']);
});

test('a key another slot holds swaps the two; the nth key of a multi-key action is its own slot', () => {
  const a = slotCode(slot('attack'));
  const m = slotCode(slot('move'));
  expect(rebindKey(slot('move'), a)).toBe(slot('attack'));
  expect([slotCode(slot('move')), slotCode(slot('attack'))]).toEqual([a, m]);
  const second = slotCode(slot('train', 1));
  expect(rebindKey(slot('train', 0), second)).toBe(slot('train', 1));
  expect(BINDINGS.train).toHaveLength(4);
});

test('fixed keys (digits, Esc, modifiers, keys outside the slots) are refused', () => {
  for (const code of ['Digit1', 'Escape', 'ShiftLeft', 'Backspace'])
    expect([code, rebindKey(slot('move'), code)]).toEqual([code, 'fixed']);
  expect(hotkey('move')).toBe('M');
});

test('Tab is the subgroup key and can be rebound; another action may take it by swapping', () => {
  expect([hotkey('subgroup'), rebindKey(slot('move'), 'Tab')]).toEqual(['Tab', slot('subgroup')]);
  expect([slotCode(slot('move')), slotCode(slot('subgroup'))]).toEqual(['Tab', 'KeyM']);
});

test('every key stays bound once after rebinding and reset', () => {
  rebindKey(slot('stop'), 'KeyJ');
  rebindKey(slot('hold'), 'KeyJ');
  const codes = KEY_SLOTS.map(slotCode);
  expect(new Set(codes).size).toBe(codes.length);
  resetKeys();
  expect([hotkey('stop'), hotkey('hold'), PREFS.keys]).toEqual(['S', 'H', {}]);
});

test('stored keys apply together (swaps included); a clash keeps the defaults', () => {
  applyKeys({ 'move.0': 'KeyA', 'attack.0': 'KeyM' });
  expect([hotkey('move'), hotkey('attack')]).toEqual(['A', 'M']);
  resetKeys();
  applyKeys({ 'move.0': 'KeyA' });
  applyKeys({ 'stop.0': 'Digit2' });
  expect([hotkey('move'), hotkey('stop')]).toEqual(['M', 'S']);
});

test('msgLog is a rebindable slot: Enter by default, any free key after, other slots never take Enter', () => {
  const log = slot('msgLog');
  expect(log).toBeDefined();
  expect(slotCode(log)).toBe('Enter');
  expect(rebindKey(slot('move'), 'Enter')).toBe('fixed');
  expect(rebindKey(log, slotCode(slot('move')))).toBe('fixed');
  expect(rebindKey(log, 'KeyJ')).toBe(null);
  expect(BINDINGS.msgLog).toEqual(['key:KeyJ']);
  expect(rebindKey(slot('move'), 'Enter')).toBe('fixed');
  expect(rebindKey(log, 'Enter')).toBe(null);
  expect(slotCode(log)).toBe('Enter');
});

test('default Enter on msgLog is no clash in applyKeys; a stored msgLog key applies', () => {
  applyKeys({ 'move.0': 'KeyJ' });
  expect([hotkey('move'), slotCode(slot('msgLog'))]).toEqual(['J', 'Enter']);
  resetKeys();
  applyKeys({ 'msgLog.0': 'KeyJ' });
  expect(BINDINGS.msgLog).toEqual(['key:KeyJ']);
});
