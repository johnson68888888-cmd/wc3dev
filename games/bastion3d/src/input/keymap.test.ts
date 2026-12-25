// Key rebinding: free keys move, taken keys swap, fixed keys refuse, stored keys apply only when they do not clash.
import { afterEach, expect, test } from 'vitest';
import { PREFS } from '../app/prefs.ts';
import { KEY_SLOTS, type KeySlot } from '../data/settings.ts';
import { hotkey } from '../hud/hotkeys.ts';
import {
  applyKeys,
  BINDINGS,
  defaultLabel,
  gameBindings,
  isKeyDefault,
  keyOwner,
  rebindKey,
  resetKey,
  resetKeys,
  slotCode,
  trainIndex,
} from './keymap.ts';

const slot = (action: string, n = 0): KeySlot => KEY_SLOTS.find((s) => s.action === action && s.n === n) as KeySlot;
afterEach(resetKeys);

test('train gestures dispatch once per key and distinguish the shifted recruitment slots', () => {
  const train = gameBindings().train;
  for (const [i, binding] of BINDINGS.train.entries()) {
    const trigger = binding.replace('key:Shift+', 'key:');
    expect(train.filter((t) => t === trigger)).toHaveLength(1);
    expect(trainIndex(trigger as typeof binding, trigger !== binding)).toBe(i);
  }
  expect(trainIndex('key:KeyQ', false)).toBe(-1);
});
test('spectator rebinds independently of Space and keeps Shift after restoring preferences', () => {
  const key = slot('spectate');
  expect(slotCode(key)).toBe('Shift+Space');
  expect(gameBindings().spectate).toEqual(['key:Space']);
  expect(rebindKey(key, 'KeyM')).toBe('fixed');
  expect(rebindKey(key, 'Slash')).toBe(null);
  const saved = PREFS.keys;
  resetKeys();
  applyKeys(saved);
  expect(gameBindings().spectate).toEqual(['key:Slash']);
  expect(slotCode(slot('home'))).toBe('Space');
  expect(rebindKey(slot('move'), 'Slash')).toBe('fixed');
});

test('control and Shift return-all rebind independently, persist and cannot double-fire another action', () => {
  const a = slot('ctl');
  const b = slot('ctlAll');
  expect([a.group, b.group, hotkey('ctl'), hotkey('ctlAll')]).toEqual(['unit', 'unit', 'J', 'Shift+J']);
  expect(gameBindings().ctlAll).toEqual(gameBindings().ctl);
  expect(rebindKey(b, 'KeyM')).toBe('fixed');
  expect(rebindKey(b, 'Slash')).toBe(null);
  expect(rebindKey(a, 'Comma')).toBe(null);
  expect(rebindKey(slot('stop'), 'Slash')).toBe('fixed');
  const saved = PREFS.keys;
  resetKeys();
  applyKeys(saved);
  expect([hotkey('ctl'), hotkey('ctlAll')]).toEqual([',', 'Shift+/']);
  expect(gameBindings().ctlAll).toEqual(['key:Slash']);
});

test('a previous J binding survives the addition of deputy keys without resetting the other bindings', () => {
  applyKeys({ 'move.0': 'KeyJ', 'stop.0': 'Comma' });
  expect([hotkey('move'), hotkey('stop')]).toEqual(['J', ',']);
  expect([hotkey('ctl'), hotkey('ctlAll')]).toEqual(['M', 'Shift+M']);
});

test('item slot keys rebind with conflict checks', () => {
  const [a, b] = [slot('item', 0), slot('item', 1)];
  expect(KEY_SLOTS.filter((s) => s.action === 'item')).toHaveLength(BINDINGS.item.length);
  const bCode = slotCode(b);
  expect(rebindKey(a, bCode)).toBe(b);
  expect(BINDINGS.item.slice(0, 2)).toEqual([`key:${bCode}`, 'key:Numpad7']);
  expect(rebindKey(a, 'Digit1')).toBe('fixed');
});

test('a free key moves the slot, and hotkey hints follow', () => {
  expect(keyOwner('Comma')).toBe(null);
  expect(rebindKey(slot('move'), 'Comma')).toBe(null);
  expect([hotkey('move'), PREFS.keys]).toEqual([',', { 'move.0': 'Comma' }]);
  expect(BINDINGS.move).toEqual(['key:Comma']);
});

test('a key another slot holds swaps the two; the nth key of a multi-key action is its own slot', () => {
  const a = slotCode(slot('attack'));
  const m = slotCode(slot('move'));
  expect(rebindKey(slot('move'), a)).toBe(slot('attack'));
  expect([slotCode(slot('move')), slotCode(slot('attack'))]).toEqual([a, m]);
  const second = slotCode(slot('train', 1));
  expect(rebindKey(slot('train', 0), second)).toBe(slot('train', 1));
  expect(BINDINGS.train).toHaveLength(21);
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
  rebindKey(slot('stop'), 'Comma');
  rebindKey(slot('hold'), 'Comma');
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
  expect(rebindKey(log, 'Comma')).toBe(null);
  expect(BINDINGS.msgLog).toEqual(['key:Comma']);
  expect(rebindKey(slot('move'), 'Enter')).toBe('fixed');
  expect(rebindKey(log, 'Enter')).toBe(null);
  expect(slotCode(log)).toBe('Enter');
});

test('default Enter on msgLog is no clash in applyKeys; a stored msgLog key applies', () => {
  applyKeys({ 'move.0': 'Comma' });
  expect([hotkey('move'), slotCode(slot('msgLog'))]).toEqual([',', 'Enter']);
  resetKeys();
  applyKeys({ 'msgLog.0': 'Comma' });
  expect(BINDINGS.msgLog).toEqual(['key:Comma']);
});

test('resetKey restores a single binding (free or swapped) without disturbing unrelated bindings', () => {
  const atk = slot('attack');
  const rot = slot('camRotRight');
  const mv = slot('move');
  expect(isKeyDefault(atk)).toBe(true);
  expect(defaultLabel(atk)).toBe('A');
  expect(defaultLabel(slot('ctlAll'))).toBe('Shift+J');
  rebindKey(mv, 'Comma');
  rebindKey(atk, slotCode(rot));
  expect([isKeyDefault(atk), isKeyDefault(rot), isKeyDefault(mv)]).toEqual([false, false, false]);
  expect(resetKey(atk)).toBe(rot);
  expect([isKeyDefault(atk), isKeyDefault(rot), isKeyDefault(mv)]).toEqual([true, true, false]);
  expect(resetKey(mv)).toBe(null);
  expect(isKeyDefault(mv)).toBe(true);
});
