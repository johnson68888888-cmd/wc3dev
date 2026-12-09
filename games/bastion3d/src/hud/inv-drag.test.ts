// Drop-target decision of the inventory drag: slot, ground, shop panel, cancel.
import { expect, test } from 'vitest';
import { dragging, dropAction, slotDown } from './inv-drag.ts';

test('inv-drag: where a release lands decides move, drop, sell or nothing', () => {
  expect(dropAction(1, { kind: 'slot', slot: 4 }, false)).toEqual({ kind: 'move', from: 1, to: 4 });
  expect(dropAction(1, { kind: 'slot', slot: 1 }, false)).toEqual({ kind: 'none' });
  expect(dropAction(2, { kind: 'ground' }, false)).toEqual({ kind: 'drop', slot: 2 });
  expect(dropAction(3, { kind: 'shop' }, false)).toEqual({ kind: 'sell', slot: 3 });
  expect(dropAction(3, { kind: 'hud' }, false)).toEqual({ kind: 'none' });
});

test('inv-drag: cancel does nothing wherever the pointer is', () => {
  for (const hit of [{ kind: 'slot', slot: 4 }, { kind: 'ground' }, { kind: 'shop' }] as const)
    expect(dropAction(1, hit, true)).toEqual({ kind: 'none' });
});

test('inv-drag: slotDown survives a throwing setPointerCapture and starts no drag', () => {
  const src = {
    setPointerCapture: () => {
      throw new DOMException('inactive pointer', 'InvalidStateError');
    },
  };
  const e = { button: 0, shiftKey: false, ctrlKey: false, pointerId: 1, clientX: 0, clientY: 0, currentTarget: src };
  expect(() =>
    slotDown(e as unknown as PointerEvent, 0, { start() {}, move() {}, drop() {}, sell() {} }),
  ).not.toThrow();
  expect(dragging()).toBe(false);
});
