// Small TSL helpers: GLSL habits kept valid in WGSL, per-material numbers as uniforms.
import { float, smoothstep, uniform, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';

/** smoothstep that also accepts falling edges (a > b), which WGSL leaves undefined. */
export function sstep(a: number, b: number, x: THREE.Node<'float'> | number): THREE.Node<'float'> {
  return a > b ? smoothstep(b, a, x).oneMinus() : smoothstep(a, b, x);
}

/** Colour as a uniform, not a constant: materials differing only in colours then share one shader program. */
export function uRgb(c: readonly [number, number, number]): THREE.UniformNode<'color', THREE.Color> {
  return uniform(new THREE.Color(c[0], c[1], c[2]));
}

/**
 * Opaque colour: vec4(rgb, 1) whose `.a` is the constant 1. three's shadow pass reads only `colorNode.a`, and a
 * swizzle of vec4(rgb, 1) still evaluates rgb, so every noise-coloured material would get its own costly shadow
 * program.
 */
export function opaque(rgb: THREE.Node<'vec3'>): THREE.Node<'vec4'> {
  const c = vec4(rgb, 1);
  const one = float(1);
  for (const k of ['a', 'w']) Object.defineProperty(c, k, { value: one });
  return c;
}
