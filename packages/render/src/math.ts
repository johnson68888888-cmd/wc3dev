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

/** The room where something at most `drop` m above the ground can throw its shadow into `view`: the view's planes moved
 *  out towards the light at `toLight` (unit vector). A box outside it casts nothing the view shows. No allocation. */
export function casterFrustum(
  view: THREE.Frustum,
  toLight: THREE.Vector3,
  drop: number,
  out: THREE.Frustum,
): THREE.Frustum {
  const far = drop / Math.max(toLight.y, 1e-3);
  for (let i = 0; i < 6; i++) {
    const p = out.planes[i].copy(view.planes[i]);
    p.constant += Math.max(0, -far * p.normal.dot(toLight));
  }
  return out;
}

/** World size of one texel of an orthographic shadow camera's live extent (games may resize it per frame). */
export function shadowTexelSize(left: number, right: number, mapWidth: number): number {
  return (right - left) / mapWidth;
}

/**
 * Snaps `p` to whole shadow texels in the light's view plane (basis of three's lookAt with up = +Y; `dir` points from
 * the target towards the light), keeping the depth component. A panning shadow box then moves in texel steps, so the
 * sampled shadow pattern stays put instead of shimmering. Writes into `out` (may be `p`); no allocation.
 */
export function snapToShadowTexels(
  p: THREE.Vector3,
  dir: THREE.Vector3,
  texel: number,
  out: THREE.Vector3,
): THREE.Vector3 {
  // x = up × dir (normalised), y = dir × x
  let xx = dir.z;
  let xz = -dir.x;
  const xl = Math.sqrt(xx * xx + xz * xz);
  if (xl < 1e-6 || !(texel > 0)) return out.copy(p);
  xx /= xl;
  xz /= xl;
  const yx = dir.y * xz;
  const yy = dir.z * xx - dir.x * xz;
  const yz = -dir.y * xx;
  const dx = p.x * xx + p.z * xz;
  const dy = p.x * yx + p.y * yy + p.z * yz;
  const sx = Math.round(dx / texel) * texel - dx;
  const sy = Math.round(dy / texel) * texel - dy;
  return out.set(p.x + sx * xx + sy * yx, p.y + sy * yy, p.z + sx * xz + sy * yz);
}
