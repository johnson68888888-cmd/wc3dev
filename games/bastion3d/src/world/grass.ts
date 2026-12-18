// Instanced Tripo plants with crossed cards at a distance, swaying in wind and flattened by construction.
import { rng, TAU } from '@wc3dev/core';
import { InstanceCells, yawMatrix } from '@wc3dev/render';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  attribute,
  cameraViewMatrix,
  cos,
  float,
  mix,
  normalize,
  positionGeometry,
  positionWorld,
  sin,
  smoothstep,
  step,
  texture,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import sheet from '../assets/ground/grass.webp?url';
import { BUILDING_ASSETS } from '../data/building-study.ts';
import { GRASS, meadowCover, WIND } from '../data/terrain.ts';
import { SNOW_LOOK } from '../data/weather.ts';
import { viewFrustum } from '../render/camera.ts';
import { prop } from '../render/prop.ts';
import { camera, detail, onDetail, scene } from '../render/render.ts';
import { GU } from '../render/uniforms.ts';
import { windSway } from '../weather/wind.ts';
import { fogLight } from './fog-tex.ts';
import { CELL, cellIdx, gBlock, HALF } from './grid.ts';
import { groundY } from './heights.ts';
import { mapUV, siteTex } from './site.ts';
import { splatAt } from './splat.ts';

/** Stagger the two silhouettes to break up radial rosettes at gameplay distance. */
function tuftGeo(): THREE.BufferGeometry {
  const q: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 2; k++) {
    const height = GRASS.cardH * (k ? 0.78 : 1);
    const g = new THREE.PlaneGeometry(GRASS.cardW, height);
    g.translate(0, height / 2, k ? 0.11 : -0.06);
    g.rotateY((k * Math.PI) / 2);
    q.push(g);
  }
  return mergeGeometries(q);
}

/** Per tuft: aAt = (x, z, scale, yaw), aCol = (r, g, b, height scale), aY = ground height; room for GRASS.max. */
const aAt = new Float32Array(GRASS.max * 4);
const aCol = new Float32Array(GRASS.max * 4);
const variants: number[] = [];
const aY = new Float32Array(GRASS.max);
/** Tufts of the map on the grid, in random order; returns their cell matrices (position, yaw and size for the
 *  cell boxes; the material places each tuft from the attributes). */
function tufts(seed: number): THREE.Matrix4[] {
  const r = rng(seed + 5);
  const span = 2 * (HALF - GRASS.edge);
  const tries = (GRASS.tries * span * span) / 100;
  const out: THREE.Matrix4[] = [];
  for (let i = 0; i < tries && out.length < GRASS.max; i++) {
    const x = (r() - 0.5) * span;
    const z = (r() - 0.5) * span;
    const g = splatAt(x, z, 0);
    const cc = cellIdx(x, z);
    if (
      cc < 0 ||
      (gBlock[cc] !== CELL.free && gBlock[cc] !== CELL.building) ||
      g < GRASS.minGrass + r() * GRASS.grassRange ||
      splatAt(x, z, 2) > GRASS.maxCobble
    )
      continue;
    const cover = meadowCover(x, z);
    const s = (GRASS.scale + r() * GRASS.scaleRange * g) * (0.63 + 0.36 * cover);
    const a = r() * TAU;
    const v = 0.84 + 0.12 * cover + 0.12 * ((a * 3.1) % 1);
    const n = out.length;
    const y = groundY(x, z);
    const edge = gBlock[cc + 1] === CELL.tree || gBlock[cc - 1] === CELL.tree;
    const sy = (edge ? 0.88 : 0.48 + 0.36 * cover * g) * (0.82 + 0.36 * ((a * 5.3) % 1));
    variants[n] = (edge ? 2 : 0) + Number(a > Math.PI);
    aAt.set([x, z, s, a], n * 4);
    aY[n] = y;
    aCol.set([v, v, v, sy], n * 4);
    out.push(new THREE.Matrix4());
    yawMatrix(out[n].elements, 0, x, y, z, a, s, s * sy, s);
  }
  return out;
}

/** Trampled tufts collapse; blades sway (tips most); then scale, yaw and place the tuft. */
function grassPosition(): THREE.Node<'vec3'> {
  const at = attribute<'vec4'>('aAt', 'vec4');
  const sy = attribute<'vec4'>('aCol', 'vec4').w;
  const st = texture(siteTex, mapUV(at.xy)).level(float(0));
  const keep = smoothstep(...GRASS.trample, st.r).oneMinus();
  const p = positionGeometry;
  const h = p.y.div(GRASS.cardH).clamp().pow(2);
  const w = windSway(at.x, at.y, h.mul(sy).mul(keep), WIND.grass);
  const flat = step(0.01, keep);
  const q = vec3(p.x.mul(flat).add(w.x), p.y.mul(keep), p.z.mul(flat).add(w.z)).mul(vec3(at.z, at.z.mul(sy), at.z));
  const c = cos(at.w);
  const s = sin(at.w);
  const y = q.y.add(attribute<'float'>('aY', 'float'));
  return vec3(c.mul(q.x).add(s.mul(q.z)).add(at.x), y, s.negate().mul(q.x).add(c.mul(q.z)).add(at.y));
}

function grassMat(map: THREE.Texture, card: boolean): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.9, alphaTest: 0.45 });
  m.alphaToCoverage = true;
  const idx = attribute<'float'>('kind', 'float');
  const coord = mix(uv(), vec2(idx.add(uv().x).mul(0.25), uv().y.oneMinus()), uniform(Number(card)));
  const tc = texture(map, coord);
  const tip = positionGeometry.y.div(GRASS.cardH).clamp();
  const tint = attribute<'vec4'>('aCol', 'vec4').rgb;
  const value = tc.rgb.dot(vec3(0.25, 0.62, 0.13));
  const leaf = mix(tc.rgb.mul(vec3(0.6, 0.78, 0.92)), vec3(0.58, 0.76, 0.38).mul(value), 0.55);
  // Keep dark roots and atlas mip edges close to the ground tone at grazing and overhead angles.
  const undergrowth = vec3(0.104, 0.135, 0.052);
  const blade = mix(undergrowth, leaf, mix(0.28, 0.74, tip)).mul(tint);
  const frost = GU.uSnow.mul(SNOW_LOOK.grass).mul(tip);
  m.colorNode = vec4(mix(blade, vec3(...SNOW_LOOK.frost), frost).mul(fogLight(positionWorld.xz)), tc.a);
  m.positionNode = grassPosition();
  // lit like the ground under it
  m.normalNode = normalize(cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz);
  return m;
}

const tuft = tuftGeo();
const atlas = BUILDING_ASSETS ? await new THREE.TextureLoader().loadAsync(sheet) : new THREE.Texture();
atlas.flipY = false;
atlas.colorSpace = THREE.SRGBColorSpace;
const mat = grassMat(atlas, true);
const plants = ['sedge', 'meadow', 'fern', 'briar'].map((name, variant) => {
  const piece = prop(name, GRASS.cardH * 0.84, true);
  return { variant, geo: piece.geo, mat: grassMat(piece.mat.map ?? atlas, false) };
});
let cells: InstanceCells | null = null;
let thin = 1;
onDetail((d) => {
  thin = d.grass;
  cells?.setThin(thin);
});
/** Grows the grass of the map on the grid (after genMap and the splat bake). */
export function grassBuild(seed: number): void {
  cells?.dispose();
  const levels = [
    { parts: plants, until: 14, share: 1 },
    ...GRASS.levels.map(({ until, share }) => ({ parts: [{ geo: tuft, mat }], until, share })),
  ];
  const at = tufts(seed);
  cells = new InstanceCells(levels, at, null, {
    variants,
    size: GRASS.cell,
    receiveShadow: true,
    attributes: {
      kind: { size: 1, data: Float32Array.from(variants) },
      aAt: { size: 4, data: aAt },
      aCol: { size: 4, data: aCol },
      aY: { size: 1, data: aY },
    },
  });
  cells.setThin(thin);
  scene.add(cells.group);
}

/** Per frame, after the camera moved: each cell thins out with its distance and hides outside the view. */
export function grassView(): void {
  cells?.update(camera.position, detail.lod, viewFrustum);
}
