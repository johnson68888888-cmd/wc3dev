// glowFamily: many additive instanced effects drawn by one shader program, each effect a uniform-picked branch.
import { Fn, If, uniform, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { FxIn } from './fx-instances.ts';
import { perMaterial } from './per-material.ts';

type V3 = THREE.Node<'vec3'>;
/** An effect's colour (added to the screen) from its instance's progress and seed. */
export type GlowFn = (i: FxIn) => V3;
/** An effect's light (rgb, added) and shade (alpha: how much of what is behind it goes dark). */
export type SpellFn = (i: FxIn) => THREE.Node<'vec4'>;
type GlowMat = (i: FxIn) => THREE.MeshBasicNodeMaterial;
type Blend = (m: THREE.MeshBasicNodeMaterial) => void;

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
  const lit =
    (k: K): SpellFn =>
    (i) =>
      vec4(glows[k](i), 1);
  const spells = Object.fromEntries((Object.keys(glows) as K[]).map((k) => [k, lit(k)]));
  return family(spells as Record<K, SpellFn>, (m) => {
    m.blending = THREE.AdditiveBlending;
  });
}

/** As glowFamily (one program of its own), for effects that also darken what they cover: premultiplied blending. */
export function spellFamily<K extends string>(spells: Readonly<Record<K, SpellFn>>): Record<K, GlowMat> {
  return family(spells, (m) => {
    m.blending = THREE.CustomBlending;
    m.blendSrc = THREE.OneFactor;
    m.blendDst = THREE.OneMinusSrcAlphaFactor;
  });
}

function family<K extends string>(glows: Readonly<Record<K, SpellFn>>, blend: Blend): Record<K, GlowMat> {
  const keys = Object.keys(glows) as K[];
  const kind = perMaterial(uniform(0), (m) => m.userData.effect as number);
  const graph = (i: FxIn): THREE.Node<'vec4'> =>
    Fn(() => {
      const out = vec4(0).toVar();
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
  // one graph for all who pass the same input nodes: three writes a shader per graph, 10 ms each
  const graphs = new Map<FxIn['t'], { seed: FxIn['seed']; colour: THREE.Node<'vec4'> }>();
  const make =
    (k: K): GlowMat =>
    (i) => {
      let g = graphs.get(i.t);
      if (g?.seed !== i.seed) {
        g = { seed: i.seed, colour: graph(i) };
        graphs.set(i.t, g);
      }
      const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
      m.side = THREE.DoubleSide;
      blend(m);
      // face order does not matter, so double-sided ones draw in one pass (one pipeline, one draw call)
      m.forceSinglePass = true;
      m.polygonOffset = true;
      m.polygonOffsetFactor = GROUND_BIAS;
      m.colorNode = g.colour;
      m.userData.effect = keys.indexOf(k);
      return m;
    };
  return Object.fromEntries(keys.map((k) => [k, make(k)])) as Record<K, GlowMat>;
}
