// The fire on a blade as shape and material: torn flames along both of its edges, that lean towards the point and blow
// off it. The blade itself is pale steel at white heat with the same flames running over it.
import { fbm, snoise } from '@wc3dev/render';
import {
  attribute,
  Discard,
  Fn,
  float,
  mix,
  normalView,
  positionGeometry,
  positionViewDirection,
  smoothstep,
  texture,
  uv,
  vec3,
  vec4,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { GU } from '../render/uniforms.ts';

type F = T.Node<'float'>;
type V = T.Node<'vec3'>;
/**
 * The sword's own measures, metres along +y: where its edge begins, its point, and how far the fire reaches past it.
 */
export const BRAND = { root: 2.9, tip: 10.5, fire: 13.5 } as const;
/** Awake his sword is as many times as thick and as long. */
export const BRANDED = [1.18, 1.32] as const;

/** The fire of his sword is pale: a breath of orange, cream, and nearly white. */
export const paleFire = (k: F): V =>
  mix(
    mix(vec3(0.5, 0.1, 0.012), vec3(1.2, 0.46, 0.11), smoothstep(0, 0.45, k)),
    vec3(1.55, 1.22, 0.78),
    smoothstep(0.45, 1, k),
  );
const [ALONG, OUT] = [56, 9];
/** One sheet: a grid along the blade and outwards from its edge, turned `lean` out of the blade's plane. */
function flap(side: number, lean: number, at: number[], uvs: number[], ways: number[]): void {
  for (let i = 0; i <= ALONG; i++)
    for (let j = 0; j <= OUT; j++) {
      const [u, w] = [i / ALONG, j / OUT];
      const wide = 0.42 * (1 - u ** 3);
      // short at the hilt, long where the blade ends
      const long = 0.75 + 0.95 * u + 2 * u ** 6;
      const [dx, dz] = [Math.cos(lean) * side * (1 - 0.75 * u ** 5), Math.sin(lean) * (1 - 0.6 * u ** 5)];
      const y = BRAND.root + (BRAND.tip - BRAND.root) * u + w * w * long * 1.15;
      at.push(dx * (wide + w * long * 0.62), y, dz * (0.1 + w * long * 0.5));
      uvs.push(u, w);
      ways.push(dx, 0.4, dz);
    }
}
/** Sheets that stand on the blade's edges, three to a side. `uv`: along the blade, and outwards 0..1. */
export function sheath(): T.BufferGeometry {
  const [at, uvs, ways, index]: number[][] = [[], [], [], []];
  for (const side of [-1, 1]) for (const lean of [-0.75, 0, 0.75]) flap(side, lean, at, uvs, ways);
  const row = OUT + 1;
  for (let k = 0; k + row < at.length / 3; k++)
    if (k % row < OUT && k % (row * (ALONG + 1)) < row * ALONG)
      index.push(k, k + row, k + 1, k + 1, k + row, k + row + 1);
  const geo = new T.BufferGeometry().setIndex(index);
  geo.setAttribute('position', new T.Float32BufferAttribute(at, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aWay', new T.Float32BufferAttribute(ways, 3));
  return geo;
}
/** How it hangs on a moving blade: `sway` is how far its end lags behind; and it is never still. */
function hangs(sway: V): V {
  const [p, t] = [positionGeometry, GU.uTime];
  const w = uv().y;
  const far = p.y
    .sub(BRAND.root)
    .div(BRAND.fire - BRAND.root)
    .clamp(0, 1.2);
  const lick = snoise(vec3(p.y.mul(0.75).sub(t.mul(3.2)), p.x, p.z.add(t.mul(0.7))));
  const wave = snoise(vec3(p.y.mul(0.24).sub(t.mul(1.8)), p.z.sign(), 5));
  return p.add(sway.mul(far.mul(far)).mul(w.mul(0.75).add(0.25))).add(
    attribute<'vec3'>('aWay', 'vec3')
      .mul(lick.mul(0.5).add(wave.mul(0.35)))
      .mul(w)
      .mul(far.mul(0.7).add(0.5)),
  );
}
/** `burn`: how much of it there is, 1 as a rule, more is hotter. Without `sway` it keeps its shape: many of them drawn
 *  at once cannot be bent (three has placed them by then). */
export function sheathInk(burn: F, sway?: V): T.Material {
  const m = new T.MeshBasicNodeMaterial({ side: T.DoubleSide, fog: false });
  if (sway) m.positionNode = hangs(sway);
  m.colorNode = Fn(() => {
    const [u, w] = [uv().x, uv().y];
    const [p, t] = [positionGeometry, GU.uTime];
    // each flame leans on towards the point as it leaves the edge
    const q = vec3(
      p.y.mul(0.95).sub(w.mul(0.9)).sub(t.mul(1.7)),
      w.mul(1.1).sub(t.mul(2.6)),
      p.z.add(p.x.sign().mul(4)),
    );
    const flow = fbm(q.mul(vec3(1.25, 0.8, 1)));
    const fine = snoise(q.mul(vec3(3.4, 1.7, 2)));
    const thin = w
      .mul(0.98)
      .sub(0.26)
      .add(float(1).sub(burn).max(0).mul(1.3))
      .add(smoothstep(0.12, 0, u).mul(0.5));
    const left = flow.mul(0.62).add(fine.mul(0.26)).add(0.34).sub(thin);
    Discard(left.lessThan(0));
    // thin at its rim it is orange, in the thick of it pale
    const heat = smoothstep(0, 0.5, left).mul(0.85).add(w.oneMinus().mul(0.3)).sub(w.mul(0.1));
    return vec4(paleFire(heat).mul(burn.max(1).sub(1).mul(0.35).add(1)), 1);
  })();
  return m;
}
/** Pale steel at white heat, its own work still to be read, and flames that run over it towards the point. */
export function hotSteel(map: T.Texture, heat: F): { paint: V; light: V } {
  const [p, t] = [positionGeometry, GU.uTime];
  const own = texture(map).rgb;
  const work = smoothstep(0.02, 0.5, own.r.max(own.g).max(own.b));
  const q = vec3(p.x.mul(1.5), p.y.mul(0.5).sub(t.mul(1.9)), p.z.mul(1.5));
  const run = fbm(q)
    .mul(0.65)
    .add(snoise(q.mul(vec3(2.6, 1.9, 2.6))).mul(0.24));
  const flame = smoothstep(0.04, 0.16, run);
  const graze = normalView.dot(positionViewDirection).abs().min(1).oneMinus();
  return {
    paint: mix(vec3(0.16, 0.13, 0.12), vec3(0.78, 0.7, 0.62), work),
    light: vec3(0.26, 0.19, 0.135)
      .mul(work.add(0.15))
      .add(
        paleFire(smoothstep(0.04, 0.6, run))
          .mul(flame)
          .mul(0.62),
      )
      .add(vec3(0.8, 0.36, 0.1).mul(graze).mul(graze).mul(0.6))
      .mul(heat),
  };
}
/** A sword drunk with fire, for the many that he calls. */
export function brandInk(src: T.MeshStandardMaterial, heat: F): T.Material {
  const m = new T.MeshStandardNodeMaterial();
  const { map, normalMap, roughnessMap, metalnessMap } = src;
  Object.assign(m, { map, normalMap, roughnessMap, metalnessMap, metalness: 0.4 });
  if (!map) return m;
  const { paint, light } = hotSteel(map, heat);
  m.colorNode = paint;
  m.emissiveNode = light;
  return m;
}
