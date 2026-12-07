// Vitest: tube radius profile, caps, closed loops and cross-section; spikes; crowd tags.
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { roughBox, tag, tagBy, triCount, tubeGeo } from './index.ts';
import { spikeGeo } from './tube.ts';

const UP = [
  [0, 0, 0],
  [0, 1, 0],
  [0, 2, 0],
] as const;
const TUB = 16;
const RAD = 8;
/** Distance from the y axis of ring i's vertices (a tube straight up y). */
const ring = (g: THREE.BufferGeometry, i: number): number[] => {
  const p = g.getAttribute('position');
  return Array.from({ length: RAD }, (_, j) => Math.hypot(p.getX(i * RAD + j), p.getZ(i * RAD + j)));
};

describe('tubeGeo', () => {
  it('follows the radius profile along the spine, closed by its caps', () => {
    const g = tubeGeo(UP, (t) => 0.1 + 0.2 * t, { tub: TUB, rad: RAD, lump: 0, e: 0.1, cap1: false });
    expect(g.getAttribute('position').count).toBe((TUB + 1) * RAD);
    expect(triCount(g)).toBe(TUB * RAD * 2);
    for (const r of ring(g, 0)) expect(r).toBeCloseTo(0);
    for (const r of ring(g, TUB / 2)) expect(r).toBeCloseTo(0.2, 2);
    for (const r of ring(g, TUB)) expect(r).toBeCloseTo(0.3, 2);
  });

  it('closes a loop without a seam: every edge is shared by two triangles', () => {
    const loop = Array.from({ length: 8 }, (_, i) => [Math.sin(i * 0.785), 0, Math.cos(i * 0.785)] as const);
    const g = tubeGeo(loop, () => 0.05, { tub: TUB, rad: RAD, closed: true });
    expect(g.getAttribute('position').count).toBe(TUB * RAD);
    const edges = new Map<string, number>();
    const idx = g.getIndex()?.array ?? [];
    for (let t = 0; t < idx.length; t += 3)
      for (let k = 0; k < 3; k++) {
        const [a, b] = [idx[t + k], idx[t + ((k + 1) % 3)]].sort((x, y) => x - y);
        edges.set(`${a},${b}`, (edges.get(`${a},${b}`) ?? 0) + 1);
      }
    expect([...edges.values()].every((n) => n === 2)).toBe(true);
  });

  it('squashes the cross-section by sx / sz and lumps it reproducibly', () => {
    const flat = tubeGeo(UP, () => 0.2, { tub: TUB, rad: RAD, lump: 0, sx: 1, sz: 0.5, cap0: false, cap1: false });
    const r = ring(flat, TUB / 2);
    expect(Math.max(...r)).toBeCloseTo(0.2, 2);
    expect(Math.min(...r)).toBeCloseTo(0.1, 2);
    const lumpy = (): ArrayLike<number> =>
      tubeGeo(UP, () => 0.2, { lump: 0.2, seed: 3 }).getAttribute('position').array;
    expect(lumpy()).toEqual(lumpy());
    expect(lumpy().length).toBe(65 * 32 * 3);
  });

  it('spikeGeo rises len along +y, leaning toward +z, and tapers to a point', () => {
    const g = spikeGeo(1, 0.1, 0.5);
    g.computeBoundingBox();
    const b = g.boundingBox as THREE.Box3;
    expect(b.max.y).toBeCloseTo(1, 1);
    expect(b.max.z).toBeGreaterThan(0.45);
    expect(b.min.y).toBeGreaterThan(-0.12);
  });
});

describe('crowd tags', () => {
  it('tag fills colour, part and skin and drops other attributes', () => {
    const g = tag(new THREE.BoxGeometry(), 3, [0.5, 0.4, 0.3], 1);
    const n = g.getAttribute('position').count;
    expect(g.getAttribute('aPart').count).toBe(n);
    expect(g.getAttribute('aSkin').getX(0)).toBe(1);
    expect(g.getAttribute('color').getY(n - 1)).toBeCloseTo(0.4);
    expect(g.getAttribute('uv')).toBeUndefined();
  });

  it('tagBy paints colour and skin per vertex', () => {
    const g = tagBy(roughBox(1, 1, 1, 0), 2, (_x, y) => (y > 0 ? [1, 0, 0, 1] : [0, 0, 1]));
    const p = g.getAttribute('position');
    const c = g.getAttribute('color');
    const s = g.getAttribute('aSkin');
    for (let i = 0; i < p.count; i++) {
      expect(c.getX(i)).toBe(p.getY(i) > 0 ? 1 : 0);
      expect(s.getX(i)).toBe(p.getY(i) > 0 ? 1 : 0);
    }
    expect(g.getAttribute('aPart').getX(0)).toBe(2);
  });
});
