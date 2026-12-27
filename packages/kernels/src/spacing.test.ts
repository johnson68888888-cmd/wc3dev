// Exact reference including mutable positions, disabled bodies, clipped searches and the slot-order reduction.
import { rng } from '@wc3dev/core';
import { expect, test } from 'vitest';
import { SpacingGrid } from './index.ts';

const SHARES = new Float64Array([0.5, 0.7, 1, 0.3, 0.5, 0.8, 0, 0.2, 0.5]);

function direct(a: Float64Array, size: number, i: number, extent: number): [number, number] {
  let x = 0;
  let z = 0;
  for (let j = 0; j < size * 4; j += 4) {
    if (j === 4 * i || a[j + 2] < 0) continue;
    const dx = a[4 * i] - a[j];
    const dz = a[4 * i + 1] - a[j + 1];
    const dd = dx * dx + dz * dz;
    if (dd <= 1e-6 || dd >= extent * extent) continue;
    const d = Math.sqrt(dd);
    const gap = a[4 * i + 2] + a[j + 2];
    if (d >= gap) continue;
    const p = ((gap - d) / d) * SHARES[3 * a[4 * i + 3] + a[j + 3]];
    x += dx * p;
    z += dz * p;
  }
  return [x, z];
}

test('later discs see all earlier cell crossings, deaths and changes of size with exact force order', () => {
  const roll = rng(105);
  const g = new SpacingGrid(32, 1, 1024, SHARES);
  try {
    const a = new Float64Array(g.rows.length);
    for (const n of [1024, 80, 0, 859, 1024]) {
      const span = n === 859 ? 1 : 39;
      for (let i = 0; i < n; i++) a.set([(roll() - 0.5) * span, (roll() - 0.5) * span, 0.2 + roll(), i % 3], i * 4);
      g.rows.set(a);
      g.index(n);
      for (let i = 0; i < n; i++) {
        const k = 4 * i;
        const r = 0.65 + roll() * 2.2;
        const got = g.push(i, a[k], a[k + 1], a[k + 2], a[k + 3], r, 1e-6);
        expect([...got]).toEqual(direct(a, n, i, r));
        a[k] += got[0] * 0.05 + roll() * 4 - 2;
        a[k + 1] += got[1] * 0.05;
        a[k + 2] = i % 5 ? 0.7 : -1;
        a[k + 3] = (i + 1) % 3;
        g.move(i, a[k], a[k + 1], a[k + 2], a[k + 3]);
      }
    }
  } finally {
    g.free();
  }
});

test('a contact on either squared boundary, an absent body and the moving slot itself add nothing', () => {
  const g = new SpacingGrid(8, 2, 5, SHARES);
  try {
    g.rows.set([0.3, 0, 1, 0, 0.001, 0, 1, 2, 1, 0, 1, 0, -0.3, 0, -1, 0, 0, 0, 1, 1]);
    g.index(5);
    expect([...g.push(0, 0, 0, 1, 0, 1, 1e-6)]).toEqual([0, 0]);
    expect(() => g.index(6)).toThrow();
  } finally {
    g.free();
  }
});
