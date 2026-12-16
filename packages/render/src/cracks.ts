// Ground impact cracks (TSL): radial and cellular cracks around recent slam points that darken and glow, then fade.
import { abs, atan, exp, Fn, float, If, length, max, min, mix, smoothstep, uniformArray, vec3, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { snoise, voronoiEdge } from './noise.ts';

/** Ring of impact slots: each vec4 = (x, z, start time, strength); a start time far in the past means unused. */
export class Impacts {
  readonly slots: THREE.Vector4[];
  readonly node: THREE.UniformArrayNode<'vec4'>;
  private next = 0;

  readonly n: number;

  constructor(n: number) {
    this.n = n;
    this.slots = Array.from({ length: n }, () => new THREE.Vector4(0, 0, -99, 0));
    this.node = uniformArray<'vec4'>(this.slots, 'vec4');
  }

  /** Starts cracks at (x, z) at shader time `t`, overwriting the oldest slot. */
  add(x: number, z: number, t: number, strength = 1): void {
    this.slots[this.next].set(x, z, t, strength);
    this.next = (this.next + 1) % this.n;
  }

  clear(): void {
    for (const slot of this.slots) slot.set(0, 0, -99, 0);
    this.next = 0;
  }
}

/**
 * Applies the cracks of every impact slot at ground position `xz` to colour `col`; `uTime` is the shader clock
 * the slots' start times were taken from.
 * Returns vec4(darkened colour, glow of fresh cracks); cracks spread in ~40 ms and fade between 9 and 14 s.
 */
export function impactCracks(
  col0: THREE.Node<'vec3'>,
  xz: THREE.Node<'vec2'>,
  uTime: THREE.Node<'float'>,
  imp: Impacts,
): THREE.Node<'vec4'> {
  return Fn(() => {
    const col = col0.toVar();
    const glow = float(0).toVar();
    for (let i = 0; i < imp.n; i++) {
      const im = imp.node.element(i);
      const age = uTime.sub(im.z);
      If(age.greaterThan(0).and(age.lessThan(14)), () => {
        const d2 = xz.sub(im.xy);
        const d = length(d2);
        const R = min(age.mul(25), 1).mul(5.5).mul(im.w);
        // Beyond R the mask is 0 and nothing changes: skip the noise for the rest of the screen.
        If(d.lessThan(R), () => {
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
      });
    }
    return vec4(col, glow);
  })();
}
/** Emissive colour of fresh cracks: `hit` is impactCracks' result (glow in .a). */
export function crackGlow(hit: THREE.Node<'vec4'>): THREE.Node<'vec3'> {
  return vec3(4, 1.3, 0.25).mul(hit.a);
}
