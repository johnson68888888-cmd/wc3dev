// Shape builders and mesh ops: sizes, placement, seams, transformed copies, merging.
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { beamGeo, blobGeo, deform, lumpy, merge, roughBox, stakeGeo, triCount, xf } from './index.ts';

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

  it('beamGeo spans the two points with its cross-section', () => {
    const g = beamGeo([0, 0, 0], [0, 4, 0], 0.2, 0.2, 0);
    const b = box(g);
    expect(b.min.y).toBeCloseTo(0);
    expect(b.max.y).toBeCloseTo(4);
    expect(b.max.x - b.min.x).toBeCloseTo(0.2);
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
