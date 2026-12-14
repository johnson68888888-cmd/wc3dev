// Wind sway offset shared by the tree and grass shaders (look numbers in data/terrain.ts WIND; the wind itself is
// the uWindDir / uWindAmp uniforms from wind-state.ts).
import { cos, sin, vec3 } from 'three/tsl';
import type * as THREE from 'three/webgpu';
import type { WindLook } from '../data/terrain.ts';
import { WIND } from '../data/terrain.ts';
import { GU } from '../render/uniforms.ts';

/** Horizontal offset for a vertex at world (x, z), scaled by `h` (0 at the root, growing toward the tip): sway along
 *  and across the wind, plus a lean along it that grows with its strength. */
export function windSway(
  x: THREE.Node<'float'>,
  z: THREE.Node<'float'>,
  h: THREE.Node<'float'>,
  w: WindLook,
): THREE.Node<'vec3'> {
  const t = GU.uTime;
  const amp = GU.uWindAmp;
  const gain = amp.mul(WIND.gain).add(WIND.calm);
  const along = sin(t.mul(w.rateX).add(x.mul(w.xByX)).add(z.mul(w.xByZ)))
    .mul(w.ampX)
    .mul(gain)
    .add(amp.mul(w.lean))
    .mul(h);
  const across = cos(t.mul(w.rateZ).add(x.mul(w.zByX)))
    .mul(w.ampZ)
    .mul(gain)
    .mul(h);
  const d = GU.uWindDir;
  return vec3(d.x.mul(along).sub(d.y.mul(across)), 0, d.y.mul(along).add(d.x.mul(across)));
}
