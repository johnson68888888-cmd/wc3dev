// One shader for the steel a hero wears or raises at his best: the iron guard's wall of shields and the +10 ornaments.
// `aTint` and `aHeat` light runes and rim (shields); `blood` turns on the lit edge and the blood creeping down the flat
// (the blademaster's swords); `glow` is an even light of its own (feathers, crystals).
import { fbm, lightMap, perMaterial, shareGraph } from '@wc3dev/render';
import {
  attribute,
  exp,
  mix,
  normalView,
  positionGeometry,
  positionViewDirection,
  smoothstep,
  texture,
  uniform,
  vec3,
} from 'three/tsl';
import * as T from 'three/webgpu';
import type { Piece } from '../render/prop.ts';
import { GU } from '../render/uniforms.ts';

const BINS = 40;
const SAMPLES = 24;
/** Height of the guard, in blade lengths from the middle: the edge is lit on the side of the point only. */
const GUARD = 0.2;

/** Half the width of the sword at each vertex's height, so that the shader knows where its edge runs. */
export function edgeWidths(geo: T.BufferGeometry): Float32Array {
  const pos = geo.getAttribute('position');
  const wide = new Float32Array(BINS + 1);
  const at = (i: number) => (geo.index ? geo.index.getX(i) : i);
  const bin = (y: number) => Math.min(BINS, Math.max(0, Math.round((y + 0.5) * BINS)));
  const count = geo.index?.count ?? pos.count;
  for (let i = 0; i < count; i++) {
    // the triangles are longer than a bin: walk along their sides
    const a = at(i);
    const b = at(i % 3 === 2 ? i - 2 : i + 1);
    for (let k = 0; k <= SAMPLES; k++) {
      const u = k / SAMPLES;
      const j = bin(pos.getY(a) * (1 - u) + pos.getY(b) * u);
      wide[j] = Math.max(wide[j], Math.abs(pos.getX(a) * (1 - u) + pos.getX(b) * u));
    }
  }
  return Float32Array.from({ length: pos.count }, (_, i) => Math.max(0.004, wide[bin(pos.getY(i))]));
}

export interface SteelLook {
  tint: T.ColorRepresentation;
  metal: number;
  rough: number;
  glow?: number;
  blood?: number;
}
/** In place of a rune map. Filtered like the models' own: an unfiltered texture would compile a second shader. */
const dark = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
dark.magFilter = dark.minFilter = T.LinearFilter;
dark.wrapS = dark.wrapT = T.RepeatWrapping;
dark.needsUpdate = true;

/** The lit edge and the running blood of a sword whose point is down. */
function wound(): T.Node<'vec3'> {
  const p = positionGeometry;
  const blade = smoothstep(GUARD, GUARD - 0.06, p.y);
  const across = p.x.abs().div(attribute('aHalf', 'float')).saturate();
  const edge = smoothstep(0.78, 0.98, across).mul(blade);
  // the blood runs towards the point, thicker where the flat is hollow
  const flow = fbm(vec3(p.x.mul(16), p.y.mul(6).add(GU.uTime.mul(0.32)), p.z.mul(9)));
  const vein = exp(flow.abs().mul(-22)).mul(across.oneMinus().mul(0.8).add(0.2)).mul(blade);
  const beat = GU.uTime.mul(2.4).add(p.y.mul(7)).sin().mul(0.22).add(0.78);
  const rim = normalView.dot(positionViewDirection).abs().oneMinus().saturate().pow(3);
  return vec3(0.95, 0.012, 0.03)
    .mul(edge)
    .add(vec3(0.62, 0.002, 0.012).mul(vein.mul(beat)))
    .add(vec3(0.16, 0.002, 0.01).mul(rim))
    .add(vec3(0.012, 0, 0.001));
}

interface Steel {
  runes: T.Texture;
  blood: number;
  glow: T.Color;
}
const steel = (m: T.Material) => m.userData as Steel;
/** The one graph of them all. */
function steelGraph(): T.MeshStandardNodeMaterial {
  const m = new T.MeshStandardNodeMaterial();
  const rim = normalView.z.abs().oneMinus().pow(2.4);
  const runes = perMaterial(texture(dark), (o) => steel(o).runes).rgb.dot(vec3(0.34));
  m.emissiveNode = attribute<'vec3'>('aTint', 'vec3')
    .mul(mix(rim.mul(0.55), rim.add(0.4), runes.saturate()))
    .mul(attribute<'float'>('aHeat', 'float'))
    .add(wound().mul(perMaterial(uniform(0), (o) => steel(o).blood)))
    .add(perMaterial(uniform(new T.Color()), (o) => steel(o).glow));
  return m;
}
let graph: T.MeshStandardNodeMaterial | undefined;
/** Paints `m` from the model's own maps. The geometry needs `aHalf` (edgeWidths), `aTint` and `aHeat`. */
export function steelSkin(m: T.MeshStandardNodeMaterial, src: T.MeshStandardMaterial, look: SteelLook): void {
  m.map = src.map;
  m.normalMap = src.normalMap;
  m.roughnessMap = src.roughnessMap;
  m.metalnessMap = src.metalnessMap;
  m.flatShading = false;
  m.color.set(look.tint);
  m.metalness = look.metal;
  m.roughness = look.rough;
  m.userData = {
    runes: lightMap(src) ?? dark,
    blood: look.blood ?? 0,
    glow: new T.Color(look.glow ?? 0),
  } satisfies Steel;
  graph ??= steelGraph();
  shareGraph(graph, m);
}

/** An ornament of `max` instances at most, its runes dark. */
export function ornamentMesh({ geo, mat }: Piece, max: number, look: SteelLook): T.InstancedMesh {
  geo.setAttribute('aHalf', new T.BufferAttribute(edgeWidths(geo), 1));
  geo.setAttribute('aHeat', new T.InstancedBufferAttribute(new Float32Array(max), 1));
  geo.setAttribute('aTint', new T.InstancedBufferAttribute(new Float32Array(max * 3), 3));
  const skin = new T.MeshStandardNodeMaterial();
  steelSkin(skin, mat, look);
  return new T.InstancedMesh(geo, skin, max);
}
