// Small TSL math helpers that keep GLSL habits valid in WGSL.
import { smoothstep } from 'three/tsl';
import type { Node } from 'three/webgpu';

/** smoothstep that also accepts falling edges (a > b), which WGSL leaves undefined. */
export function sstep(a: number, b: number, x: Node<'float'> | number): Node<'float'> {
  return a > b ? smoothstep(b, a, x).oneMinus() : smoothstep(a, b, x);
}
