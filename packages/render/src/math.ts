// Small TSL helpers: GLSL habits kept valid in WGSL, per-material numbers as uniforms.
import { smoothstep, uniform } from 'three/tsl';
import * as THREE from 'three/webgpu';

/** smoothstep that also accepts falling edges (a > b), which WGSL leaves undefined. */
export function sstep(a: number, b: number, x: THREE.Node<'float'> | number): THREE.Node<'float'> {
  return a > b ? smoothstep(b, a, x).oneMinus() : smoothstep(a, b, x);
}

/** Colour as a uniform, not a constant: materials differing only in colours then share one shader program. */
export function uRgb(c: readonly [number, number, number]): THREE.UniformNode<'color', THREE.Color> {
  return uniform(new THREE.Color(c[0], c[1], c[2]));
}
