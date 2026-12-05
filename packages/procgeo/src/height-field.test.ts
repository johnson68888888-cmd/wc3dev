// heightField: symmetric stops, fine inside and coarsening outside; vertices on h(x, z), faces up.
import { describe, expect, it } from 'vitest';
import { fieldStops, heightField } from './index.ts';

const G = { half: 240, inner: 100, step: 2, outerStep: 4 };

describe('heightField', () => {
  it('spaces stops by step inside and grows them to outerStep at the edge', () => {
    const s = fieldStops(G);
    expect(s[0]).toBeCloseTo(-240);
    expect(s[s.length - 1]).toBeCloseTo(240);
    expect(s.map((x, i) => x + s[s.length - 1 - i]).every((x) => Math.abs(x) < 1e-9)).toBe(true);
    const gaps = s.slice(1).map((x, i) => [(x + s[i]) / 2, x - s[i]] as const);
    expect(gaps.every(([, d]) => d > 0)).toBe(true);
    expect(Math.max(...gaps.filter(([m]) => Math.abs(m) < 100).map(([, d]) => d))).toBeCloseTo(2);
    expect(Math.max(...gaps.map(([, d]) => d))).toBeLessThan(4.1);
    expect(s.length).toBeLessThan(200);
  });
  it('puts every vertex on h and every face up', () => {
    const h = (x: number, z: number): number => Math.sin(x * 0.1) + z * 0.01;
    const g = heightField({ half: 20, inner: 5, step: 1, outerStep: 3 }, h);
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) expect(p.getY(i)).toBeCloseTo(h(p.getX(i), p.getZ(i)), 5);
    const n = g.getAttribute('normal');
    for (let i = 0; i < n.count; i++) expect(n.getY(i)).toBeGreaterThan(0.9);
  });
});
