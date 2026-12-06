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
import { CELL, cellIdx, gBlock } from './grid.ts';
import { onDetail, scene } from './render.ts';
import { siteTex } from './site.ts';
import { splatAt } from './splat.ts';
import { GU } from './uniforms.ts';

/** Three crossed cards. */
function tuftGeo(): THREE.BufferGeometry {
  const q: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 3; k++) {
    const g = new THREE.PlaneGeometry(0.75, 0.55);
    g.translate(0, 0.275, 0);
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
  for (let i = 0; i < 160000 && at.length < 60000 * 4; i++) {
    const x = (r() - 0.5) * 190;
    const z = (r() - 0.5) * 190;
    const g = splatAt(x, z, 0);
    const cc = cellIdx(x, z);
    if (cc < 0 || gBlock[cc] === CELL.tree || g < 0.3 + r() * 0.5 || splatAt(x, z, 2) > 0.2) continue;
    const s = 0.6 + r() * 0.8 * g;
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
  const st = texture(siteTex, at.xy.add(96).div(192)).level(float(0));
  const keep = smoothstep(0.25, 0.55, st.r).oneMinus();
  const p = positionGeometry;
  const h = uv().y.mul(uv().y);
  const t = GU.uTime;
  const sx = sin(t.mul(1.7).add(at.x.mul(0.3)).add(at.y.mul(0.2)))
    .mul(0.09)
    .mul(h);
  const sz = cos(t.mul(1.3).add(at.x.mul(0.2)))
    .mul(0.06)
    .mul(h);
  const flat = step(0.01, keep);
  const q = vec3(p.x.mul(flat).add(sx), p.y.mul(keep), p.z.mul(flat).add(sz)).mul(vec3(at.z, at.z.mul(sy), at.z));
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
