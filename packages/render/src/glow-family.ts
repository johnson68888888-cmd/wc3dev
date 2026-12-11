// glowFamily: many additive instanced effects drawn by one shader program, each effect a uniform-picked branch.
import { Fn, If, uniform, vec3, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { FxIn } from './fx-instances.ts';

type V3 = THREE.Node<'vec3'>;
/** An effect's colour (added to the screen) from its instance's progress and seed. */
export type GlowFn = (i: FxIn) => V3;
type GlowMat = (i: FxIn) => THREE.MeshBasicNodeMaterial;

/** Depth bias of the family, so effects lying on the ground draw over it. */
const GROUND_BIAS = -3;

/**
 * Material factories for FxInstances, one per effect, that all compile to one program and one pipeline: the effect is
 * a branch picked by a uniform (uniform control flow, so only its own branch runs per pixel). Every member draws
 * additive, double-sided and depth-biased, without fog or depth writes; a closed mesh therefore adds both faces.
 * Shared inputs (progress, seed, positionGeometry, uniforms) must be globals in the shader, so a branch reads nothing
 * another branch computed.
 */
export function glowFamily<K extends string>(glows: Readonly<Record<K, GlowFn>>): Record<K, GlowMat> {
  const keys = Object.keys(glows) as K[];
  const make =
    (k: K): GlowMat =>
    (i) => {
      const kind = uniform(keys.indexOf(k));
      const colour = Fn(() => {
        const out = vec3(0).toVar();
        let chain = If(kind.equal(0), () => {
          out.assign(glows[keys[0] as K](i));
        });
        for (let j = 1; j < keys.length; j++) {
          chain = chain.ElseIf(kind.equal(j), () => {
            out.assign(glows[keys[j] as K](i));
          });
        }
        return out;
      })();
      const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
      m.side = THREE.DoubleSide;
      m.blending = THREE.AdditiveBlending;
      // additive: face order does not matter, so double-sided ones draw in one pass (one pipeline, one draw call)
      m.forceSinglePass = true;
      m.polygonOffset = true;
      m.polygonOffsetFactor = GROUND_BIAS;
      m.colorNode = vec4(colour, 1);
      return m;
    };
  return Object.fromEntries(keys.map((k) => [k, make(k)])) as Record<K, GlowMat>;
}
