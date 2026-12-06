// Wind sway offset shared by the tree and grass shaders (look numbers in data/terrain.ts WIND).
import { cos, sin, vec3 } from 'three/tsl';
import type * as THREE from 'three/webgpu';
import type { WindLook } from './data/terrain.ts';
import { GU } from './uniforms.ts';

/** Horizontal offset for a vertex at world (x, z), scaled by `h` (0 at the root, growing toward the tip). */
export function windSway(
  x: THREE.Node<'float'>,
  z: THREE.Node<'float'>,
  h: THREE.Node<'float'>,
  w: WindLook,
): THREE.Node<'vec3'> {
  const t = GU.uTime;
  const dx = sin(t.mul(w.rateX).add(x.mul(w.xByX)).add(z.mul(w.xByZ)))
    .mul(w.ampX)
    .mul(h);
  const dz = cos(t.mul(w.rateZ).add(x.mul(w.zByX)))
    .mul(w.ampZ)
    .mul(h);
  return vec3(dx, 0, dz);
}
