// glowFamily: one material per effect, all with the same render state (so they share one pipeline).
import { float, vec3, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { glowFamily, spellFamily } from './glow-family.ts';

const i = { t: float(0.5), seed: float(0.2) };
const state = (m: { blending: number; side: number; polygonOffsetFactor: number; depthWrite: boolean }): string =>
  [m.blending, m.side, m.polygonOffsetFactor, m.depthWrite].join();

describe('glowFamily', () => {
  it('makes a material per effect with one shared render state', () => {
    const F = glowFamily({ a: () => vec3(1, 0, 0), b: ({ t }) => vec3(t), c: ({ seed }) => vec3(seed) });
    const mats = [F.a(i), F.b(i), F.c(i)];
    expect(new Set(mats.map(state)).size).toBe(1);
    expect(mats.every((m) => m.colorNode !== null && m.transparent)).toBe(true);
  });

  it('spellFamily members share one state that darkens as well as adds', () => {
    const F = spellFamily({ a: () => vec4(1, 0, 0, 0.5), b: ({ t }) => vec4(t) });
    const mats = [F.a(i), F.b(i)];
    expect(new Set(mats.map(state)).size).toBe(1);
    expect(mats[0].blending).toBe(THREE.CustomBlending);
    expect(mats[0].blendDst).toBe(THREE.OneMinusSrcAlphaFactor);
  });
});
