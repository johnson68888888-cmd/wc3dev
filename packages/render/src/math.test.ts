// opaque(): the alpha the shadow pass reads is a constant, independent of the colour graph.
import { positionWorld, sin } from 'three/tsl';
import type * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { opaque } from './math.ts';

describe('opaque', () => {
  it('gives a constant 1 for .a and .w, and keeps the colour for .rgb', () => {
    const rgb = sin(positionWorld);
    const c = opaque(rgb);
    for (const a of [c.a, c.w] as unknown as THREE.ConstNode<'float', number>[]) {
      expect(a.isConstNode).toBe(true);
      expect(a.value).toBe(1);
    }
    expect((c.rgb as unknown as THREE.SplitNode).node).toBe(c);
  });
});
