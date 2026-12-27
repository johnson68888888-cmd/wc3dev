// Cross-check the WebAssembly paths against an independent all-directions flood.
import { expect, test } from 'vitest';
import { MarchGrid } from './march.ts';

function distances(g: MarchGrid, s: number): Float64Array {
  const n = g.n;
  const open = g.open;
  const costs = new Float64Array(n * n).fill(Number.POSITIVE_INFINITY);
  const queue = [s];
  costs[s] = 0;
  for (let i = 0; i < queue.length; i++) {
    const a = queue[i];
    for (let k = 0; k < 9; k++) {
      const dx = (k % 3) - 1;
      const dz = Math.floor(k / 3) - 1;
      const b = a + dx + n * dz;
      if ((a % n) + dx < 0 || (a % n) + dx >= n || !open[b] || !open[a + dx] || !open[a + n * dz]) continue;
      const cost = costs[a] + (dx && dz ? 338 : 239);
      if (costs[b] <= cost) continue;
      costs[b] = cost;
      queue.push(b);
    }
  }
  return costs;
}

function walk(g: MarchGrid, a: number, b: number, r: number): number {
  const n = g.n;
  const dx = (b % n) - (a % n);
  const dz = Math.floor(b / n) - Math.floor(a / n);
  const steps = Math.max(Math.abs(dx), Math.abs(dz));
  if (r < 0.01 && dx && dz && Math.abs(dx) !== Math.abs(dz)) throw Error('Unexpected bend');
  for (let j = 0; j <= steps * 8; j++)
    for (const shift of [-r, r])
      for (const side of [-r, r]) {
        const t = j / (Math.max(steps, 1) * 8);
        const x = Math.floor((a % n) + 0.5 + dx * t + shift);
        const z = Math.floor(Math.floor(a / n) + 0.5 + dz * t + side);
        if (!g.open[x + n * z]) throw Error('Path through blocked cell');
      }
  return steps * (dx && dz ? 338 : 239);
}

function check(g: MarchGrid, s: number, smooth: boolean) {
  const costs = distances(g, s);
  for (let t = 0; t < costs.length; t++) g.orders.set([s, t], 2 * t);
  let first = 0;
  while (first < costs.length) {
    const used = g.run(costs.length - first);
    if (!used) throw Error('No progress');
    compare(g, s, costs, first, used, smooth);
    first += used;
    g.orders.copyWithin(0, used * 2);
  }
}

function compare(g: MarchGrid, s: number, costs: Float64Array, first: number, used: number, smooth: boolean) {
  const stream = g.paths;
  let at = 0;
  for (let t = first; t < first + used; t++) {
    let a = s;
    let length = 0;
    const count = stream[at++];
    if (count < 0) {
      if (Number.isFinite(costs[t])) throw Error(`Missed path ${s} to ${t}`);
      continue;
    }
    for (let k = count - 1; k >= 0; k--) {
      const b = stream[at + k];
      length += walk(g, a, b, smooth ? 0.3 : 0.001);
      a = b;
    }
    at += count;
    if (a !== t || !Number.isFinite(costs[t]) || (!smooth && length !== costs[t]))
      throw Error(`Bad path ${s} to ${t} (${length} vs ${costs[t]})`);
  }
}

function verify(g: MarchGrid, smooth: boolean) {
  g.commit(smooth ? 0.3 : -1, smooth ? 8 : 0);
  for (let s = 0; s < g.open.length; s += 23) if (g.open[s]) check(g, s, smooth);
}

test('formation batch follows eight-way costs, never cuts corners, and resets all shortcuts on a gate change', () => {
  const g = new MarchGrid(13);
  let seed = 123;
  for (let k = 0; k < 36; k++) {
    for (let i = 0; i < g.open.length; i++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      g.open[i] = +(seed / 2 ** 32 > (k % 5) * 0.09);
    }
    verify(g, false);
    verify(g, true);
  }
  g.free();
});

test('oversized result returns a prefix to resume, views survive unrelated allocations', () => {
  const g = new MarchGrid(12);
  g.open.fill(1);
  g.commit();
  const other = new MarchGrid(512);
  g.orders.fill(0);
  for (let i = 1; i < g.orders.length; i += 2) g.orders[i] = 142;
  expect(g.run(MarchGrid.batch)).toBeGreaterThan(0);
  expect(g.run(MarchGrid.batch)).toBeLessThan(MarchGrid.batch);
  expect(g.paths[1]).toBe(142);
  expect(() => g.run(MarchGrid.batch + 1)).toThrow();
  expect(() => g.commit(0.6)).toThrow();
  g.orders.set([-1, 1, 1, 1]);
  expect(g.run(2)).toBe(2);
  expect([...g.paths.slice(0, 2)]).toEqual([-1, 0]);
  other.free();
  g.free();
});
