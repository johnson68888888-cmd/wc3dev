// Grass tufts per map: up to 60k instanced alpha cards that sway and vanish where buildings trample the ground.
import { rng, TAU } from '@wc3dev/core';
import { instancedGeo } from '@wc3dev/procgeo';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  attribute,
  cameraViewMatrix,
  cos,
  float,
  mix,
  normalize,
  positionGeometry,
  sin,
  smoothstep,
  step,
  texture,
  uv,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { TX } from './bake.ts';
import { GRASS, WIND } from './data/terrain.ts';
import { SNOW_LOOK } from './data/weather.ts';
import { CELL, cellIdx, gBlock, HALF } from './grid.ts';
import { groundY } from './heights.ts';
import { onDetail, scene } from './render.ts';
import { mapUV, siteTex } from './site.ts';
import { splatAt } from './splat.ts';
import { GU } from './uniforms.ts';
import { windSway } from './wind.ts';

/** Three crossed cards. */
function tuftGeo(): THREE.BufferGeometry {
  const q: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 3; k++) {
    const g = new THREE.PlaneGeometry(GRASS.cardW, GRASS.cardH);
    g.translate(0, GRASS.cardH / 2, 0);
    g.rotateY((k * Math.PI) / 3);
    q.push(g);
  }
  return mergeGeometries(q);
}

/** Per tuft: aAt = (x, z, scale, yaw), aCol = (r, g, b, height scale), aY = ground height; room for GRASS.max. */
const aAt = new THREE.InstancedBufferAttribute(new Float32Array(GRASS.max * 4), 4);
const aCol = new THREE.InstancedBufferAttribute(new Float32Array(GRASS.max * 4), 4);
const aY = new THREE.InstancedBufferAttribute(new Float32Array(GRASS.max), 1);
/** Tufts of the map on the grid; returns how many. */
function tufts(seed: number): number {
  const r = rng(seed + 5);
  const span = 2 * (HALF - GRASS.edge);
  const tries = (GRASS.tries * span * span) / 100;
  let n = 0;
  for (let i = 0; i < tries && n < GRASS.max; i++) {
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
    const s = GRASS.scale + r() * GRASS.scaleRange * g;
    const a = r() * TAU;
    const v = 0.75 + 0.5 * ((a * 3.1) % 1);
    aAt.setXYZW(n, x, z, s, a);
    aY.setX(n, groundY(x, z));
    aCol.setXYZW(n, v * 1.05, v, v * 0.8, 0.8 + 0.4 * ((a * 5.3) % 1));
    n++;
  }
  aAt.needsUpdate = aCol.needsUpdate = aY.needsUpdate = true;
  return n;
}

/** Trampled tufts collapse; blades sway (tips most); then scale, yaw and place the tuft. */
function grassPosition(): THREE.Node<'vec3'> {
  const at = attribute<'vec4'>('aAt', 'vec4');
  const sy = attribute<'vec4'>('aCol', 'vec4').w;
  const st = texture(siteTex, mapUV(at.xy)).level(float(0));
  const keep = smoothstep(...GRASS.trample, st.r).oneMinus();
  const p = positionGeometry;
  const h = uv().y.mul(uv().y);
  const w = windSway(at.x, at.y, h, WIND.grass);
  const flat = step(0.01, keep);
  const q = vec3(p.x.mul(flat).add(w.x), p.y.mul(keep), p.z.mul(flat).add(w.z)).mul(vec3(at.z, at.z.mul(sy), at.z));
  const c = cos(at.w);
  const s = sin(at.w);
  const y = q.y.add(attribute<'float'>('aY', 'float'));
  return vec3(c.mul(q.x).add(s.mul(q.z)).add(at.x), y, s.negate().mul(q.x).add(c.mul(q.z)).add(at.y));
}

function grassMat(): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.9, alphaTest: 0.45 });
  m.alphaToCoverage = true;
  const tc = texture(TX.blades.alb, uv());
  const tint = attribute<'vec4'>('aCol', 'vec4').rgb;
  const blade = tc.rgb
    .mul(tc.rgb)
    .mul(tint)
    .mul(mix(0.45, 1, uv().y));
  const frost = GU.uSnow.mul(SNOW_LOOK.grass).mul(uv().y);
  m.colorNode = vec4(mix(blade, vec3(...SNOW_LOOK.frost), frost), tc.a);
  m.positionNode = grassPosition();
  // lit like the ground under it
  m.normalNode = normalize(cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz);
  return m;
}

const geo = instancedGeo(tuftGeo());
geo.setAttribute('aAt', aAt);
geo.setAttribute('aCol', aCol);
geo.setAttribute('aY', aY);
geo.instanceCount = 0;
let tuftCount = 0;
let thin = 1;
// tufts are in random order: any prefix is an even thinning
onDetail((d) => {
  thin = d.grass;
  geo.instanceCount = Math.round(tuftCount * thin);
});
/** Grows the grass of the map on the grid (after genMap and the splat bake). */
export function grassBuild(seed: number): void {
  tuftCount = tufts(seed);
  geo.instanceCount = Math.round(tuftCount * thin);
}
const grass = new THREE.Mesh(geo, grassMat());
grass.receiveShadow = true;
grass.frustumCulled = false;
scene.add(grass);
