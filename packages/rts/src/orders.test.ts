// Order rules: patrol turns around at each end, move / attack end in stop, a lost target stops the unit.
import { expect, test } from 'vitest';
import { newOrder, ORDER_RULES, orderArrived, orderLostTarget, setOrder, setTarget } from './orders.ts';

test('patrol runs back and forth between the given point and where the unit stood', () => {
  const o = newOrder(0, 0);
  setOrder(o, 'patrol', 10, 5, 1, 2);
  expect(orderArrived(o)).toBe(true);
  expect([o.x, o.z, o.x2, o.z2]).toEqual([1, 2, 10, 5]);
  expect(orderArrived(o)).toBe(true);
  expect([o.x, o.z]).toEqual([10, 5]);
  expect(o.kind).toBe('patrol');
});

test('move and attack-move end in stop on arrival; hold and stop stay', () => {
  for (const kind of ['move', 'attack'] as const) {
    const o = newOrder(0, 0);
    setOrder(o, kind, 3, 3, 0, 0);
    expect(orderArrived(o)).toBe(false);
    expect(o.kind).toBe('stop');
  }
  const h = newOrder(0, 0);
  setOrder(h, 'hold', 0, 0, 0, 0);
  orderArrived(h);
  expect(h.kind).toBe('hold');
});

test('attacking one target: losing it stops the unit; other orders ignore a lost target', () => {
  const o = newOrder(0, 0);
  setTarget(o, 42);
  expect(o).toMatchObject({ kind: 'target', target: 42 });
  orderLostTarget(o);
  expect(o).toMatchObject({ kind: 'stop', target: -1 });
  setOrder(o, 'patrol', 1, 1, 0, 0);
  orderLostTarget(o);
  expect(o.kind).toBe('patrol');
});

test('a move ignores enemies, hold and stop never walk, every other kind both walks and fights or targets', () => {
  expect(ORDER_RULES.move).toEqual({ acquire: false, walk: true, ends: true });
  expect(ORDER_RULES.hold.walk || ORDER_RULES.stop.walk).toBe(false);
  expect(ORDER_RULES.attack).toEqual({ acquire: true, walk: true, ends: true });
  expect(ORDER_RULES.patrol).toEqual({ acquire: true, walk: true, ends: false });
});
