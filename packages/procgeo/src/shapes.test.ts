// Shape builders and mesh ops: sizes, placement, seams, two-sided shells, transformed copies, merging.
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import {
  beamGeo,
  blobGeo,
  deform,
  lumpy,
  merge,
  prismGeo,
  ragGeo,
  roughBox,
  stakeGeo,
  triCount,
  twoSided,
  xf,
} from './index.ts';

const box = (g: THREE.BufferGeometry): THREE.Box3 => {
  g.computeBoundingBox();
  return g.boundingBox as THREE.Box3;
};
const size = (g: THREE.BufferGeometry): number[] => box(g).getSize(new THREE.Vector3()).toArray();
const finite = (g: THREE.BufferGeometry): boolean => g.getAttribute('position').array.every(Number.isFinite);

describe('shapes', () => {
  it('roughBox keeps its size within the noise, has no uv and no cracks at the edges', () => {
    const g = roughBox(2, 1, 0.5, 0.03);
    for (const [i, v] of size(g).entries()) expect(v).toBeCloseTo([2, 1, 0.5][i], 0);
    expect(g.getAttribute('uv')).toBeUndefined();
    expect(finite(g)).toBe(true);
    // the faces' shared edge vertices move together: as many distinct points as the grid has (5³ - 3³)
    const p = g.getAttribute('position');
    const pts = new Set(Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i), p.getZ(i)].join()));
    expect(pts.size).toBe(98);
  });

  it('prismGeo stands on y = 0, peaks at h and overhangs by `over` on each side', () => {
    const b = box(prismGeo(2, 1.5, 3, 0.25));
    expect(b.min.toArray()).toEqual([-1.25, 0, -1.75]);
    expect(b.max.toArray()).toEqual([1.25, 1.5, 1.75]);
  });

  it('beamGeo spans the two points with its cross-section', () => {
    const g = beamGeo([0, 0, 0], [0, 4, 0], 0.2, 0.2, 0);
    const b = box(g);
    expect(b.min.y).toBeCloseTo(0);
    expect(b.max.y).toBeCloseTo(4);
    expect(b.max.x - b.min.x).toBeCloseTo(0.2);
  });

  it('ragGeo hangs from y = 0 to about -h and is two-sided', () => {
    const g = ragGeo(0.3, 0.5, 1, { seg: 10, rows: 2 });
    const b = box(g);
    expect(b.max.y).toBeCloseTo(0, 2);
    expect(b.min.y).toBeCloseTo(-1, 2);
    expect(triCount(g)).toBe(2 * 2 * 10 * 2);
  });

  it('a jagged, open rag hangs lower and leaves its front gap', () => {
    const g = ragGeo(0.3, 0.5, 1, { jag: 0.2, open: 1 });
    expect(box(g).min.y).toBeLessThan(-1);
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) expect(Math.atan2(p.getX(i), p.getZ(i)) ** 2).toBeGreaterThan(0.24);
  });

  it('blobGeo with lumpy is a seamless, scaled ellipsoid', () => {
    const g = blobGeo(lumpy(2, 1, 1, 0), 16, 12);
    for (const [i, v] of size(g).entries()) expect(v).toBeCloseTo([4, 2, 2][i], 1);
    expect(g.getAttribute('position').count).toBe(16 * 11 + 2);
  });
});

describe('mesh ops', () => {
  it('deform moves every vertex in place and gives the result fresh normals', () => {
    const g = new THREE.PlaneGeometry(2, 2, 2, 2);
    const out = deform(g, (v) => {
      v.z = v.x;
    });
    expect(out).toBe(g);
    expect(size(g)).toEqual([2, 2, 2]);
    const n = g.getAttribute('normal');
    // the plane z = x tilts its normal to (-1, 0, 1) / √2
    expect(n.getX(4)).toBeCloseTo(-Math.SQRT1_2);
    expect(n.getY(4)).toBeCloseTo(0);
    expect(n.getZ(4)).toBeCloseTo(Math.SQRT1_2);
  });

  it('twoSided doubles the triangles with an inset, flipped copy', () => {
    const one = new THREE.PlaneGeometry(1, 1);
    const g = twoSided(one, 0.01);
    expect(triCount(g)).toBe(2 * triCount(one));
    const n = g.getAttribute('normal');
    const z = g.getAttribute('position');
    const last = n.count - 1;
    expect(n.getZ(0)).toBe(1);
    expect(n.getZ(last)).toBe(-1);
    expect(z.getZ(last)).toBeCloseTo(-0.01);
  });

  it('xf moves, turns and scales a copy and leaves the source alone', () => {
    const src = new THREE.BoxGeometry(1, 1, 1);
    const g = xf(src, [5, 0, 0], [0, 0, Math.PI / 2], [2, 1, 1]);
    const s = size(g);
    expect(s[0]).toBeCloseTo(1);
    expect(s[1]).toBeCloseTo(2);
    expect(box(g).getCenter(new THREE.Vector3()).x).toBeCloseTo(5);
    expect(g.getAttribute('uv')).toBeUndefined();
    expect(src.getAttribute('uv')).toBeDefined();
  });

  it('merge joins indexed and non-indexed geometries into one indexed geometry', () => {
    const g = merge([new THREE.BoxGeometry(), new THREE.BoxGeometry().toNonIndexed()]);
    expect(triCount(g)).toBe(24);
    expect(g.getAttribute('uv')).toBeUndefined();
  });
});

describe('stakeGeo', () => {
  it('stands on y = 0 and ends in a tip', () => {
    const b = box(stakeGeo(1.6, 0.12, 0, 0.35));
    expect(b.min.y).toBeCloseTo(0);
    expect(b.max.y).toBeCloseTo(1.95);
  });
});
