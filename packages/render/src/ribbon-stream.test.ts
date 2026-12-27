// Decode the same template addresses as the vertex stage. Cross-sections never connect different attacks.
import * as T from 'three/webgpu';
import { expect, it } from 'vitest';
import { type RibbonInk, RibbonStream } from './ribbon-stream.ts';

const basic = [2.3, 1, 0.08] as const;
const gold: RibbonInk = [
  [-1, 0.5, 0.7, 1, 0],
  [-0.35, 2.6, 1.1, 0.04, 0.54],
  [0, 6.2, 4, 1.63, 1],
  [0.31, 3.8, 0.8, 0.01, 0.7],
  [1, 0.8, 0.5, 0, 0],
];
function point(stream: RibbonStream, x: number, first: boolean, ink: RibbonInk = basic): void {
  stream.point(first, x, 3, 1, 2, 0.4, -0.5, ink, 0.9);
}

it('retains the mesh prefix and winds each link just like four adjacent quads', () => {
  const s = new RibbonStream(5);
  const g = new T.BufferGeometry();
  s.layout(g, new Float32Array([1, 2, 3]), new Float32Array([1, 1, 1, -7]), new Float32Array([4, 0, 0, 0]), [0, 0, 0]);
  const i = g.getIndex();
  if (!i) throw Error('index missing');
  expect([...i.array.slice(0, 9)]).toEqual([50, 50, 50, 0, 5, 6, 6, 1, 0]);
  expect(g.getAttribute('color').getW(50)).toBe(-7);
  expect(g.getAttribute('position').getY(50)).toBe(2);
  expect(g.getAttribute('joints').getX(50)).toBe(4);
  point(s, 20, true);
  point(s, 21, false);
  point(s, 41, true, gold);
  point(s, 42, false, gold);
  point(s, 43, false, basic);
  point(s, 90, false);
  expect(s.flush()).toBe(72);
  const p = g.getAttribute('position');
  const x = (v: number): number => s.controls.getX(s.controls.getW(p.getX(v)) + p.getY(v));
  expect([x(0), x(5), x(10), x(15), x(20), x(25)]).toEqual([20, 21, 41, 42, 42, 43]);
  expect(s.controls.updateRanges).toEqual([{ start: 0, count: 60 }]);
  expect(s.stops.updateRanges).toEqual([{ start: 0, count: 40 }]);
});

it('keeps all five custom weights and widths, forgets unfinished strokes and resets colours', () => {
  const s = new RibbonStream(3);
  point(s, 2, true);
  expect(s.flush()).toBe(0);
  point(s, 15, true, gold);
  point(s, 20, false, gold);
  expect(s.flush()).toBe(24);
  expect(s.controls.getX(0)).toBe(15);
  for (let j = 0; j < 5; j++) {
    const k = j * 2;
    expect(s.stops.getX(k + 1)).toBeCloseTo(gold[j][0]);
    expect(s.stops.getX(k)).toBeCloseTo(gold[j][1]);
    expect(s.stops.getW(k)).toBeCloseTo(gold[j][4]);
  }
  point(s, 12, true);
  point(s, 30, false);
  expect(s.flush()).toBe(24);
  expect(s.controls.getW(1)).toBe(-1);
  expect(s.controls.getX(2)).toBeCloseTo(basic[0]);
  expect(s.stops.updateRanges).toHaveLength(0);
  expect(s.flush()).toBe(0);
});
