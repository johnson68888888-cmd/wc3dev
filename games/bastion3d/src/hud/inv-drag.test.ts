// Drop-target decision of the inventory drag: slot, ground, shop panel, cancel.
import { expect, test } from 'vitest';
import { dropAction } from './inv-drag.ts';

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
