// One opaque layered Kit material for both stages. A per-copy scale of zero selects the finished building.
import {
  abs,
  attribute,
  dot,
  normalView,
  positionGeometry,
  positionLocal,
  positionViewDirection,
  sin,
  vec3,
} from 'three/tsl';
import { HORDE_ART as A, TISSUE, TISSUE_NAMES } from '../data/horde-art.ts';
import { SURF, SURF_NAMES } from './bake.ts';
import { LAYER_ATTR, type TriLayer, triMat } from './tri-mat.ts';
import { GU } from './uniforms.ts';

const layer = attribute<'float'>(LAYER_ATTR);
const is = (name: keyof typeof TISSUE) => layer.equal(TISSUE_NAMES.indexOf(name));
const LIFT = 1.6;
/** Tissues that are not wet. The throat is matt, or its dome mirrors the sky. */
const ROUGH: Partial<Record<keyof typeof TISSUE, [number, number]>> = {
  ivory: [0.48, 0.73],
  rot: [0.48, 0.73],
  maw: [0.75, 0.95],
};
export const HORDE_MAT = triMat(
  SURF,
  TISSUE_NAMES.map((name): TriLayer => {
    const [r, g, b] = TISSUE[name];
    // Plaster's blotches read as skin and old bone; its pale baked albedo needs a small lift under the tint.
    return {
      tex: SURF_NAMES.indexOf('plaster'),
      scale: 0.45,
      tint: [r * LIFT, g * LIFT, b * LIFT],
      nstr: 0.9,
      rough: ROUGH[name] ?? [0.16, 0.32],
    };
  }),
  null,
);

/** Undo the instance scale to get the anchor. Positive for a cocoon, negative while collapsing, zero at rest. */
function livingPosition() {
  const p = positionGeometry;
  const size = attribute<'float'>(A.growth);
  const s = size.equal(0).select(1, abs(size));
  const scale = vec3(s, size.lessThan(0).select(s.mul(s), s), s);
  const base = positionLocal.sub(p.mul(scale));
  const t = GU.uTime.add(base.x.mul(0.19)).add(base.z.mul(0.11));
  const pulse = sin(t.mul(A.pulse)).mul(A.swell);
  const bud = p.mul(size.max(0)).mul(vec3(pulse.add(1), pulse.mul(-0.5).add(1), pulse.add(1)));
  const swell = sin(t.mul(A.breath))
    .sub(1)
    .mul(A.expand * 0.5);
  const breath = p.mul(swell).mul(vec3(1, 0.62, 1));
  const wave = sin(t.mul(A.boil).add(p.x.mul(4)).add(p.z.mul(3)));
  const boil = vec3(0, wave.mul(is('bubble').select(A.rise, A.rise * 0.15)), 0);
  const offset = is('bubble')
    .or(is('blood'))
    .select(boil, is('flesh').or(is('egg')).or(is('sinew')).select(breath, vec3(0)));
  const adult = size.greaterThan(0).select(vec3(0), p.add(offset).mul(scale));
  return base.add(is('membrane').or(is('cord')).select(bud, adult));
}
HORDE_MAT.positionNode = livingPosition();
const rim = abs(dot(normalView, positionViewDirection)).oneMinus().pow(2);
HORDE_MAT.emissiveNode = is('membrane').select(vec3(...A.rim).mul(rim.add(0.13)), vec3(0));
