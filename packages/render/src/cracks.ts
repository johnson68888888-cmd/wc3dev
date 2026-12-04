// Ground impact cracks (TSL): radial and cellular cracks around recent slam points that darken and glow, then fade.
import { abs, atan, exp, float, Fn, If, length, max, min, mix, smoothstep, vec3, vec4 } from 'three/tsl';
import type * as THREE from 'three/webgpu';
import { snoise, voronoiEdge } from './noise.ts';

/** Impact slots: each vec4 = (x, z, start time, strength); a start time far in the past means unused. */
export interface CrackUniforms {
  uTime: THREE.Node<'float'>;
  uImp: THREE.UniformArrayNode<'vec4'>;
}

/**
 * Applies the cracks of `n` impact slots at ground position `xz` to colour `col`.
 * Returns vec4(darkened colour, glow of fresh cracks); cracks spread in ~40 ms and fade between 9 and 14 s.
 */
export function impactCracks(
  col0: THREE.Node<'vec3'>,
  xz: THREE.Node<'vec2'>,
  U: CrackUniforms,
  n: number,
): THREE.Node<'vec4'> {
  return Fn(() => {
    const col = col0.toVar();
    const glow = float(0).toVar();
    for (let i = 0; i < n; i++) {
      const im = U.uImp.element(i);
      const age = U.uTime.sub(im.z);
      If(age.greaterThan(0).and(age.lessThan(14)), () => {
        const d2 = xz.sub(im.xy);
        const d = length(d2);
        const R = min(age.mul(25), 1).mul(5.5).mul(im.w);
        const mask = smoothstep(R.mul(0.55), R, d).oneMinus();
        const rl = abs(snoise(vec3(atan(d2.y, d2.x).mul(2.2), d.mul(0.25), im.x.mul(3.1))));
        const radial = smoothstep(0, d.mul(0.012).add(0.05), rl).oneMinus();
        const vor = voronoiEdge(xz.mul(1.6).add(im.xy));
        const cell = smoothstep(0, 0.07, vor)
          .oneMinus()
          .mul(smoothstep(0, 2.4, d).oneMinus());
        const crk = max(radial, cell).mul(mask);
        const fade = smoothstep(9, 14, age).oneMinus();
        col.assign(mix(col, vec3(0.008, 0.006, 0.005), crk.mul(0.9).mul(fade)));
        col.mulAssign(smoothstep(0, 2.2, d).oneMinus().mul(fade).mul(mask).mul(-0.4).add(1));
        glow.addAssign(crk.mul(exp(age.mul(-0.7))).mul(fade));
      });
    }
    return vec4(col, glow);
  })();
}
