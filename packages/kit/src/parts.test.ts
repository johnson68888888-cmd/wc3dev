// Vitest: every kit part builds finite geometry near its anchor, reproducibly; structures meet their stated extents.
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { Kit, type KitPart } from './index.ts';

const KEYS = 'wood planks stone rock plaster roof thatch bark dark glow metal cloth burlap'.split(' ');
const palette = (): Record<string, THREE.Material> =>
  Object.fromEntries(KEYS.map((k) => [k, new THREE.MeshBasicMaterial({ name: k })]));

const bounds = (parts: KitPart[]): THREE.Box3 => {
  const b = new THREE.Box3();
  for (const { geo } of parts) {
    geo.computeBoundingBox();
    b.union(geo.boundingBox as THREE.Box3);
  }
  return b;
};
const finite = (parts: KitPart[]): boolean =>
  parts.every(({ geo }) => geo.getAttribute('position').array.every(Number.isFinite));
const positions = (parts: KitPart[]): number[] => parts.flatMap(({ geo }) => [...geo.getAttribute('position').array]);

const P: [number, number, number] = [10, 2, -5];
const PARTS: Record<string, (k: Kit) => unknown> = {
  window: (k) => k.window({ p: P, bars: true }),
  door: (k) => k.door({ p: P, arch: true, double: true }),
  chimney: (k) => k.chimney({ p: P }),
  barrel: (k) => k.barrel({ p: P }),
  crate: (k) => k.crate({ p: P, ry: 0.4 }),
  sack: (k) => k.sack({ p: P }),
  logs: (k) => k.logs({ p: P }),
  lantern: (k) => k.lantern({ p: P }),
  banner: (k) => k.banner({ p: P, ry: 1 }),
  wheel: (k) => k.wheel({ p: P }),
  stake: (k) => k.stake({ p: P }),
  ladder: (k) => k.ladder({ p: P, h: 2 }),
};

const build = (f: (k: Kit) => unknown): KitPart[] => {
  const k = new Kit(palette());
  f(k);
  return k.merged();
};

describe('kit parts', () => {
  it.each(Object.keys(PARTS))('%s is finite, reproducible and no more than 4 m across, at its anchor', (name) => {
    const f = PARTS[name] as (k: Kit) => unknown;
    const parts = build(f);
    expect(parts.length).toBeGreaterThan(0);
    expect(finite(parts)).toBe(true);
    expect(bounds(parts).distanceToPoint(new THREE.Vector3(...P))).toBeLessThan(0.01);
    const size = bounds(parts).getSize(new THREE.Vector3());
    expect(Math.max(size.x, size.y, size.z)).toBeLessThan(4);
    expect(positions(build(f))).toEqual(positions(parts));
  });
});

describe('kit structures', () => {
  it('foundation fills its footprint up to about h', () => {
    const b = bounds(build((k) => k.foundation({ w: 3, d: 2, h: 0.5, y: 1, x: 4 })));
    for (const [v, want] of [
      [b.min.x, 2.5],
      [b.max.x, 5.5],
      [b.max.z - b.min.z, 2],
    ] as const)
      expect(Math.abs(v - want)).toBeLessThan(0.1);
    expect(b.min.y).toBeCloseTo(1, 1);
    expect(b.max.y).toBeLessThan(1.6);
  });

  it('gable peaks at y + h and overhangs the walls; ry turns the ridge', () => {
    const o = { w: 2, d: 4, h: 1.5, y: 2 };
    const b = bounds(build((k) => k.gable(o)));
    expect(b.max.y).toBeGreaterThan(3.5);
    expect(b.max.y).toBeLessThan(3.8);
    expect(b.max.z).toBeGreaterThan(2.3);
    const t = bounds(build((k) => k.gable({ ...o, ry: Math.PI / 2 })));
    expect(t.max.x).toBeCloseTo(b.max.z, 1);
  });

  it('hip, crenels and walls stay inside their boxes', () => {
    const hip = bounds(build((k) => k.hip({ w: 2, h: 1, y: 3, finial: null })));
    expect(hip.max.y).toBeCloseTo(4, 2);
    expect(hip.max.x).toBeCloseTo(1.3, 1);
    const cren = bounds(build((k) => k.crenels({ w: 4, d: 3, y: 5 })));
    expect(cren.min.y).toBeGreaterThan(4.9);
    expect(cren.max.x).toBeLessThan(2.1);
    const walls = bounds(build((k) => k.walls({ w: 3, d: 2, h: 2, y: 0.5 })));
    expect(walls.min.y).toBeGreaterThan(0.4);
    expect(walls.max.y).toBeLessThan(2.7);
    expect(walls.max.x).toBeLessThan(1.7);
  });
});
