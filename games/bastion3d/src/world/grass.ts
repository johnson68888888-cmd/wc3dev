// Instanced meadow patches. Each level keeps the same roots, dropping the smaller sedge strips first.
import { rng, TAU } from '@wc3dev/core';
import { InstanceCells, perMaterial, shareGraph, yawMatrix } from '@wc3dev/render';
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
import { IN_VIEW } from '../render/camera.ts';
import { MatteMaterial } from '../render/matte-mat.ts';
import { fillPicture } from '../render/picture.ts';
import { prop } from '../render/prop.ts';
import { camera, detail, onDetail, scene } from '../render/render.ts';
import { GU } from '../render/uniforms.ts';
import { windSway } from '../weather/wind.ts';
import { soilAt } from './domain-tex.ts';
import { fogLight } from './fog-tex.ts';
import { CELL, cellIdx, gBlock, HALF } from './grid.ts';
import { groundY } from './heights.ts';
import { mapUV, siteTex } from './site.ts';
import { splatAt } from './splat.ts';

/** Reuse the Tripo atlas across a patch, with a small lean and independent headings for the blade groups. */
function meadowGeo(count: number): THREE.BufferGeometry {
  const q: THREE.BufferGeometry[] = [];
  const random = rng(2451);
  for (let k = 0; k < count; k++) {
    const angle = k * 2.4;
    const d = GRASS.radius * Math.sqrt((k * 0.574 + 0.097) % 1);
    const height = GRASS.cardH * (1 - (0.27 * k) / GRASS.strips) * (0.74 + random() * 0.33);
    const width = GRASS.cardW * (0.8 + random() * 0.45);
    const g = new THREE.PlaneGeometry(width, height);
    g.translate(0, height / 2, 0);
    g.rotateX(0.12 + random() * 0.46);
    g.rotateY(random() * TAU);
    g.translate(Math.cos(angle) * d, -0.008, Math.sin(angle) * d);
    q.push(g);
  }
  return mergeGeometries(q);
}

/** Per tuft: aAt = (x, z, scale, yaw), aCol = (r, g, b, height scale), aY = ground height; room for GRASS.max. */
const aAt = new Float32Array(GRASS.max * 4);
const aCol = new Float32Array(GRASS.max * 4);
const variants: number[] = [];
const species = new Float32Array(GRASS.max);
const aY = new Float32Array(GRASS.max);
function plantVariant(edge: boolean, angle: number, cover: number): number {
  if (!edge && (angle * 4.3) % 1 >= 0.042 * cover) return 4;
  return (edge ? 2 : 0) + Number(angle > Math.PI);
}

const open = (c: number): boolean => c >= 0 && (gBlock[c] === CELL.free || gBlock[c] === CELL.building);
/** How grassy the ground is at (x, z); 0: under `least`, or paved. */
function meadowAt(x: number, z: number, least: number): number {
  const g = splatAt(x, z, 0);
  return g < least || splatAt(x, z, 2) > GRASS.maxCobble ? 0 : g;
}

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
    const cc = cellIdx(x, z);
    if (!open(cc)) continue;
    const g = meadowAt(x, z, GRASS.minGrass + r() * GRASS.grassRange);
    if (!g) continue;
    // the dearest question last: most tries are out by now
    const soil = soilAt(x, z);
    if (soil && Math.abs(x * 7.31) % 1 > soil.grass) continue;
    const cover = meadowCover(x, z);
    const s = GRASS.scale + r() * GRASS.scaleRange * g;
    const a = r() * TAU;
    const v = 0.75 + 0.22 * cover + 0.26 * ((a * 3.1) % 1);
    const n = out.length;
    const y = groundY(x, z);
    const edge = gBlock[cc + 1] === CELL.tree || gBlock[cc - 1] === CELL.tree;
    const sy = (edge ? 1.05 : 0.31 + 0.75 * cover * g) * (0.84 + 0.36 * ((a * 5.3) % 1)) * (soil?.height ?? 1);
    variants[n] = plantVariant(edge, a, cover);
    species[n] = variants[n] !== 4 ? variants[n] : Number((a * 2.8) % 1 < 0.13);
    aAt.set([x, z, s, a], n * 4);
    aY[n] = y;
    aCol.set([v * (1.19 - 0.38 * cover), v, v * (0.85 + 0.24 * cover), sy], n * 4);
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
  const w = windSway(at.x, at.y, h.mul(sy).mul(keep).mul(0.57), WIND.grass);
  const flat = step(0.01, keep);
  const q = vec3(p.x.mul(flat), p.y.mul(keep), p.z.mul(flat)).mul(vec3(at.z, at.z.mul(sy), at.z));
  const c = cos(at.w);
  const s = sin(at.w);
  const y = q.y.add(attribute<'float'>('aY', 'float'));
  return vec3(c.mul(q.x).add(s.mul(q.z)).add(at.x), y, s.negate().mul(q.x).add(c.mul(q.z)).add(at.y)).add(w);
}

/** `first` gives the type of the map; `card`: a strip of the sheet, by its kind. */
function grassGraph(first: THREE.Texture): THREE.MeshStandardNodeMaterial {
  const m = new MatteMaterial();
  const card = perMaterial(uniform(0), (o) => o.userData.card as number);
  const idx = attribute<'float'>('kind', 'float');
  const coord = mix(uv(), vec2(idx.add(uv().x).mul(0.25), uv().y.oneMinus()), card);
  const map = (o: THREE.MeshStandardMaterial): THREE.Texture => o.map ?? first;
  const tc = perMaterial(texture(first, coord), map);
  const tip = positionGeometry.y.div(GRASS.cardH).clamp();
  const tint = attribute<'vec4'>('aCol', 'vec4').rgb;
  const value = tc.rgb.dot(vec3(0.25, 0.62, 0.13));
  const leaf = mix(vec3(0.045, 0.074, 0.025), vec3(0.21, 0.278, 0.093), tip);
  const blade = leaf.mul(value.mul(1.36).add(0.76)).mul(tint);
  const frost = GU.uSnow.mul(SNOW_LOOK.grass).mul(tip);
  m.colorNode = vec4(mix(blade, vec3(...SNOW_LOOK.frost), frost).mul(fogLight(positionWorld.xz)), tc.a);
  m.positionNode = grassPosition();
  // lit like the ground under it
  m.normalNode = normalize(cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz);
  return m;
}
let graph: THREE.MeshStandardNodeMaterial | undefined;
function grassMat(map: THREE.Texture, card: boolean): THREE.MeshStandardNodeMaterial {
  const m = new MatteMaterial({ map, side: THREE.DoubleSide, roughness: 0.9, alphaTest: 0.31 });
  m.alphaToCoverage = true;
  m.userData.card = Number(card);
  graph ??= grassGraph(map);
  shareGraph(graph, m);
  return m;
}

const atlas = new THREE.Texture();
if (BUILDING_ASSETS) await fillPicture(atlas, sheet);
atlas.flipY = false;
atlas.colorSpace = THREE.SRGBColorSpace;
const mat = grassMat(atlas, true);
const nearGrass = { variant: 4, geo: meadowGeo(GRASS.strips), mat };
const distant = GRASS.levels.map(({ until, share, strips }) => ({
  parts: [{ geo: meadowGeo(strips), mat }],
  until,
  share,
}));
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
  const levels = [{ parts: [...plants, nearGrass], until: GRASS.near, share: 1 }, ...distant];
  const at = tufts(seed);
  cells = new InstanceCells(levels, at, null, {
    variants,
    size: GRASS.cell,
    farSize: GRASS.farCell,
    receiveShadow: true,
    attributes: {
      kind: { size: 1, data: species },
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
  cells?.update(camera.position, detail.lod, IN_VIEW, detail.ultra ? 0 : undefined);
}
