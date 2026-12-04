// Ground mesh and material (TSL): splat-blended baked layers, contact AO, boss-slam cracks and territory tint.
import { fbm3, smooth } from '@wc3dev/core';
import { snoise, sstep, voronoiEdge } from '@wc3dev/render';
import {
  abs,
  atan,
  cameraViewMatrix,
  clamp,
  exp,
  float,
  Fn,
  If,
  length,
  max,
  min,
  mix,
  normalize,
  normalWorldGeometry,
  positionWorld,
  smoothstep,
  step,
  texture,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { TX } from './bake.ts';
import { GU, IMPACTS } from './uniforms.ts';
import { scene } from './render.ts';
import { siteTex, terrTex } from './site.ts';
import { SPLAT_W, splatTex } from './splat.ts';

type F = THREE.Node<'float'>;
type V2 = THREE.Node<'vec2'>;
type V3 = THREE.Node<'vec3'>;
type V4 = THREE.Node<'vec4'>;

/** Terrain height: flat playable map, hills rising beyond it. */
export function groundH(x: number, z: number): number {
  const e = Math.max(Math.abs(x), Math.abs(z));
  return 0.06 * fbm3(x * 0.4, 0, z * 0.4, 2) + smooth(100, 170, e) * (fbm3(x * 0.02, 5, z * 0.02, 3) * 14 + 7);
}

const xz = positionWorld.xz;
const sp = texture(splatTex, xz.add(SPLAT_W / 2).div(SPLAT_W));
const st = texture(siteTex, xz.add(96).div(192));
const inMapE = sstep(98, 94, max(abs(xz.x), abs(xz.y)));
const forestW = mix(1, st.b, inMapE);
const wear = st.r.mul(inMapE);

/** Albedo+height and normal+roughness of one baked layer, two rotated scales blended to hide tiling. */
function twoScale(T: { alb: THREE.Texture; nrm: THREE.Texture }, u1: V2, u2: V2): [V4, V4] {
  const mb = sp.a.mul(0.4).add(0.3);
  return [mix(texture(T.alb, u1), texture(T.alb, u2), mb), mix(texture(T.nrm, u1), texture(T.nrm, u2), mb)];
}
/** Blends the next layer in using its height (sharper, more natural transitions). */
function layer(acc: [V4, V4], a: V4, n: V4, w: F): [V4, V4] {
  const t = clamp(w.sub(0.5).mul(2.6).add(a.a.sub(acc[0].a).mul(1.6)).add(0.5), 0, 1).mul(step(0.001, w));
  return [mix(acc[0], a, t), mix(acc[1], n, t)];
}
function layers(): [V4, V4] {
  const rot = (x: number, y: number, s: number, o: number): V2 => vec2(dotXZ(x, y), dotXZ(-y, x)).mul(s).add(o);
  let acc = twoScale(TX.dirt, xz.mul(0.27), rot(0.8, 0.6, 0.083, 0.31));
  const g = twoScale(TX.grass, xz.mul(0.21), rot(0.6, -0.8, 0.071, 0.7));
  acc = layer(acc, g[0], g[1], sp.r.mul(wear.oneMinus()).mul(forestW.mul(-0.7).add(1)));
  const tex = (T: { alb: THREE.Texture; nrm: THREE.Texture }, s: number): [V4, V4] => [
    texture(T.alb, xz.mul(s)),
    texture(T.nrm, xz.mul(s)),
  ];
  const f = tex(TX.forest, 0.23);
  acc = layer(acc, f[0], f[1], smoothstep(0.15, 0.6, forestW).mul(wear.oneMinus()));
  const m = tex(TX.mud, 0.19);
  acc = layer(acc, m[0], m[1], max(sp.g, wear.mul(0.35).mul(sp.b.oneMinus())));
  const c = tex(TX.cobble, 0.55);
  return layer(acc, c[0], c[1], sp.b);
}
function dotXZ(a: number, b: number): F {
  return xz.x.mul(a).add(xz.y.mul(b));
}

/** Boss-slam cracks: darkens `col` and returns the glow of fresh cracks in `glow`. */
const impacts = Fn(([col0]: [V3]) => {
  const col = col0.toVar();
  const glow = float(0).toVar();
  for (let i = 0; i < IMPACTS; i++) {
    const im = GU.uImp.element(i);
    const age = GU.uTime.sub(im.z);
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
});

function groundMat(): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 1, metalness: 0 });
  const [acc, accN] = layers().map((n) => n.toVar());
  let col: V3 = acc.rgb.mul(acc.rgb).mul(sp.a.mul(0.36).add(0.82));
  col = col.mul(mix(1, 0.45, st.g.mul(inMapE)));
  const hit = impacts(col).toVar();
  const terr = texture(terrTex, xz.add(96).div(192)).r;
  const show = GU.uShowTerr;
  col = mix(hit.rgb, hit.rgb.mul(vec3(0.75, 1, 1.45)).add(vec3(0, 0.012, 0.03)), smoothstep(0.3, 0.55, terr).mul(show));
  m.colorNode = vec4(col.mul(mix(0.55, 1, inMapE)), 1);
  m.roughnessNode = clamp(accN.a.mul(0.45).add(0.55), 0.2, 1);
  const tn = accN.xyz.mul(2).sub(1);
  const wn = normalWorldGeometry;
  const nw = normalize(vec3(tn.x.mul(1.2).add(wn.x), wn.y.mul(tn.z), tn.y.mul(1.2).add(wn.z)));
  m.normalNode = normalize(cameraViewMatrix.mul(vec4(nw, 0)).xyz);
  const line = smoothstep(0.3, 0.45, terr)
    .mul(sstep(0.6, 0.45, terr))
    .mul(show);
  m.emissiveNode = vec3(4, 1.3, 0.25)
    .mul(hit.a)
    .add(vec3(0.25, 0.6, 1.4).mul(line));
  return m;
}

const groundGeo = new THREE.PlaneGeometry(480, 480, 300, 300);
groundGeo.rotateX(-Math.PI / 2);
{
  const p = groundGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setY(i, groundH(p.getX(i), p.getZ(i)));
  groundGeo.computeVertexNormals();
  groundGeo.deleteAttribute('uv');
}
const ground = new THREE.Mesh(groundGeo, groundMat());
ground.receiveShadow = true;
scene.add(ground);
