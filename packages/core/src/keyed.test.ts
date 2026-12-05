// withKeys: entries keep their fields, gain their property name as key, in table order.
import { expect, expectTypeOf, test } from 'vitest';
import { withKeys } from './keyed.ts';

test('withKeys adds each entry its key, keeps fields and order, leaves the table alone', () => {
  const table = { b: { hp: 2 }, a: { hp: 1 } } as const;
  const t = withKeys(table);
  expect(t.b).toEqual({ hp: 2, key: 'b' });
  expect(Object.keys(t)).toEqual(['b', 'a']);
  expect('key' in table.a).toBe(false);
  expectTypeOf(t.a.key).toEqualTypeOf<'a'>();
  expectTypeOf(t.a.hp).toEqualTypeOf<1>();
});
