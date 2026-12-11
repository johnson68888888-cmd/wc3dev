// surfMat: every kind and setting is a uniform, so surface materials compile to one shader program (three shares a
// program between materials whose generated code is equal).
import { uniform } from 'three/tsl';
import type * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { surfMat } from './surf-mat.ts';

const U = { uTime: uniform(0), uRage: uniform(0) };
const base = { a: [0.1, 0.1, 0.1], b: [0.2, 0.2, 0.2], c: [0.3, 0.2, 0.1], d: [0, 0, 0] } as const;
const SLOTS = [
  'colorNode',
  'roughnessNode',
  'metalnessNode',
  'normalNode',
  'emissiveNode',
  'clearcoatNode',
  'sheenNode',
];

/** What decides the program besides uniform values: which node slots are set, and the constant lobe switches. */
const shape = (m: THREE.MeshPhysicalNodeMaterial): string =>
  [...SLOTS.map((k) => (m as unknown as Record<string, unknown>)[k] !== null), m.clearcoat, m.sheen, m.side].join();

describe('surfMat', () => {
  it('builds the same graph for every kind, colour and lobe weight', () => {
    const kinds = ['plain', 'veins', 'cracks', 'metal', 'glowall'] as const;
    const shapes = kinds.map((kind, i) =>
      shape(surfMat({ ...base, kind, cc: i % 2, sheen: i * 0.2, rough: 0.1 * i, glow: [i, 1, 0] }, U)),
    );
    expect(new Set(shapes).size).toBe(1);
  });
  it('the far look drops the bump and both lobes', () => {
    const m = surfMat({ ...base, lite: true, cc: 1, sheen: 1 }, U);
    expect([m.normalNode, m.clearcoatNode, m.sheenNode]).toEqual([null, null, null]);
  });
});
