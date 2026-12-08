// Vitest: packed store adds up to capacity, swap-removes rows (wide columns too), saves and loads the live rows.
// Also a seeded property test against an array model.
import { describe, expect, it } from 'vitest';
import { rng } from './math.ts';
import { createPacked } from './packed.ts';

const make = () => createPacked({ x: Float32Array, id: Int32Array, rgb: [Float32Array, 3] }, 4);

describe('createPacked', () => {
  it('adds rows up to its capacity', () => {
    const p = make();
    expect([p.add(), p.add(), p.add(), p.add(), p.add()]).toEqual([0, 1, 2, 3, -1]);
    expect(p.n).toBe(4);
    expect(p.rgb.length).toBe(12);
    p.clear();
    expect(p.add()).toBe(0);
  });

  it('remove moves the last row into the gap, every column and every value of wide ones', () => {
    const p = make();
    for (let k = 0; k < 3; k++) {
      const i = p.add();
      p.x[i] = k + 0.5;
      p.id[i] = 10 + k;
      p.rgb.set([k, k + 0.25, k + 0.75], i * 3);
    }
    p.remove(0);
    expect(p.n).toBe(2);
    expect([p.x[0], p.id[0], ...p.rgb.subarray(0, 3)]).toEqual([2.5, 12, 2, 2.25, 2.75]);
    p.remove(1);
    expect([p.n, p.id[0]]).toEqual([1, 12]);
  });

  it('save copies the live rows; load restores them into another store', () => {
    const p = make();
    for (let k = 0; k < 2; k++) p.id[p.add()] = 7 + k;
    p.rgb[5] = 0.5;
    const s = structuredClone(p.save());
    expect(s.cols.rgb.length).toBe(6);
    p.id[0] = 99;
    const q = make();
    q.load(s);
    expect([q.n, q.id[0], q.id[1], q.rgb[5]]).toEqual([2, 7, 8, 0.5]);
  });

  it('columns are enumerable properties that never change identity', () => {
    const p = make();
    const x = p.x;
    p.load(p.save());
    expect(p.x).toBe(x);
    expect(Object.keys(p)).toEqual(expect.arrayContaining(['x', 'id', 'rgb']));
  });
});

const schema = { x: Float64Array, id: Int32Array, rgb: [Float64Array, 3] } as const;
const CAP = 64;
interface Row {
  x: number;
  id: number;
  rgb: [number, number, number];
}

const rowAt = (p: ReturnType<typeof makeWide>, i: number): Row => ({
  x: p.x[i],
  id: p.id[i],
  rgb: [p.rgb[i * 3], p.rgb[i * 3 + 1], p.rgb[i * 3 + 2]],
});
const makeWide = () => createPacked(schema, CAP);
const rows = (p: ReturnType<typeof makeWide>): Row[] => Array.from({ length: p.n }, (_, i) => rowAt(p, i));

it('add / remove keep rows 0..n-1 equal to an array model over 5000 ops, save / load round-trips', () => {
  const r = rng(2024);
  const p = makeWide();
  const model: Row[] = [];
  let next = 1;
  for (let op = 0; op < 5000; op++) {
    if (model.length > 0 && (model.length === CAP || r() < 0.45)) {
      const i = Math.floor(r() * model.length);
      p.remove(i);
      model[i] = model[model.length - 1];
      model.pop();
    } else {
      const i = p.add();
      expect(i).toBe(model.length);
      const row: Row = { x: next + 0.5, id: next, rgb: [next, next + 0.25, next + 0.75] };
      next++;
      p.x[i] = row.x;
      p.id[i] = row.id;
      p.rgb.set(row.rgb, i * 3);
      model.push(row);
    }
    expect(p.n).toBe(model.length);
    if (op % 97 === 0 || op > 4990) {
      expect(rows(p), `op ${op}`).toEqual(model);
      const q = makeWide();
      q.load(structuredClone(p.save()));
      expect(rows(q), `op ${op} reload`).toEqual(model);
    }
  }
  expect(rows(p)).toEqual(model);
});
