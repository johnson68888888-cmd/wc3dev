// Grass tufts: 60k instanced alpha cards that sway and vanish where buildings trample the ground (site map).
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
import { CELL, cellIdx, gBlock } from './grid.ts';
import { onDetail, scene } from './render.ts';
import { mapUV, siteTex } from './site.ts';
import { splatAt } from './splat.ts';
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

/** Per tuft: aAt = (x, z, scale, yaw), aCol = (r, g, b, height scale). */
function tufts(geo: THREE.InstancedBufferGeometry): void {
  const r = rng(5);
  const at: number[] = [];
  const col: number[] = [];
  for (let i = 0; i < GRASS.tries && at.length < GRASS.max * 4; i++) {
    const x = (r() - 0.5) * GRASS.span;
    const z = (r() - 0.5) * GRASS.span;
    const g = splatAt(x, z, 0);
    const cc = cellIdx(x, z);
    if (
      cc < 0 ||
      gBlock[cc] === CELL.tree ||
      g < GRASS.minGrass + r() * GRASS.grassRange ||
      splatAt(x, z, 2) > GRASS.maxCobble
    )
      continue;
    const s = GRASS.scale + r() * GRASS.scaleRange * g;
    const a = r() * TAU;
    const v = 0.75 + 0.5 * ((a * 3.1) % 1);
    at.push(x, z, s, a);
    col.push(v * 1.05, v, v * 0.8, 0.8 + 0.4 * ((a * 5.3) % 1));
  }
  geo.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(at), 4));
  geo.setAttribute('aCol', new THREE.InstancedBufferAttribute(new Float32Array(col), 4));
  geo.instanceCount = at.length / 4;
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
  return vec3(c.mul(q.x).add(s.mul(q.z)).add(at.x), q.y, s.negate().mul(q.x).add(c.mul(q.z)).add(at.y));
}

function grassMat(): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.9, alphaTest: 0.45 });
  m.alphaToCoverage = true;
  const tc = texture(TX.blades.alb, uv());
  const tint = attribute<'vec4'>('aCol', 'vec4').rgb;
  m.colorNode = vec4(
    tc.rgb
      .mul(tc.rgb)
      .mul(tint)
      .mul(mix(0.45, 1, uv().y)),
    tc.a,
  );
  m.positionNode = grassPosition();
  // lit like the ground under it
  m.normalNode = normalize(cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz);
  return m;
}

const geo = instancedGeo(tuftGeo());
tufts(geo);
const tuftCount = geo.instanceCount;
// tufts are in random order: any prefix is an even thinning
onDetail((d) => {
  geo.instanceCount = Math.round(tuftCount * d.grass);
});
const grass = new THREE.Mesh(geo, grassMat());
grass.receiveShadow = true;
grass.frustumCulled = false;
scene.add(grass);
