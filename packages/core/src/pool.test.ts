// Object pool: reuses released objects, resets them on release, counts the ones out.
import { expect, test } from 'vitest';
import { createPool } from './pool.ts';

test('get reuses released objects after reset; used counts the ones out', () => {
  let made = 0;
  const pool = createPool(
    () => ({ id: made++, hits: 0 }),
    (o) => {
      o.hits = 0;
    },
  );
  const a = pool.get();
  const b = pool.get();
  a.hits = 5;
  expect(pool.used).toBe(2);
  pool.release(a);
  expect(pool.used).toBe(1);
  const c = pool.get();
  expect(c).toBe(a);
  expect(c.hits).toBe(0);
  expect(made).toBe(2);
  pool.release(b);
  pool.release(c);
  expect(pool.used).toBe(0);
});
