// The swords that hang behind the blademaster at +10: dark steel, a lit cutting edge and blood creeping down the flat.
import { fbm } from '@wc3dev/render';
import { attribute, exp, normalView, positionGeometry, positionViewDirection, smoothstep, vec3 } from 'three/tsl';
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

export function bloodSteel({ geo, mat }: Piece): T.MeshStandardNodeMaterial {
  geo.setAttribute('aHalf', new T.BufferAttribute(edgeWidths(geo), 1));
  const m = new T.MeshStandardNodeMaterial({
    map: mat.map,
    normalMap: mat.normalMap,
    roughnessMap: mat.roughnessMap,
    metalnessMap: mat.metalnessMap,
    color: 0x7d3c44,
    metalness: 0.9,
    roughness: 0.62,
  });
  const p = positionGeometry;
  const blade = smoothstep(GUARD, GUARD - 0.06, p.y);
  const across = p.x.abs().div(attribute('aHalf', 'float')).saturate();
  const edge = smoothstep(0.78, 0.98, across).mul(blade);
  // the blood runs towards the point, thicker where the flat is hollow
  const flow = fbm(vec3(p.x.mul(16), p.y.mul(6).add(GU.uTime.mul(0.32)), p.z.mul(9)));
  const vein = exp(flow.abs().mul(-22)).mul(across.oneMinus().mul(0.8).add(0.2)).mul(blade);
  const beat = GU.uTime.mul(2.4).add(p.y.mul(7)).sin().mul(0.22).add(0.78);
  const rim = normalView.dot(positionViewDirection).abs().oneMinus().saturate().pow(3);
  m.emissiveNode = vec3(0.95, 0.012, 0.03)
    .mul(edge)
    .add(vec3(0.62, 0.002, 0.012).mul(vein.mul(beat)))
    .add(vec3(0.16, 0.002, 0.01).mul(rim))
    .add(vec3(0.012, 0, 0.001));
  return m;
}
