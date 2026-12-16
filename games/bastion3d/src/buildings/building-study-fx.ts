// Isolated building study: one batch of depth-tested halos and rising motes, even while play is paused.
import { instancedGeo } from '@wc3dev/procgeo';
import { uploadFirst } from '@wc3dev/render';
import { attribute, cos, fract, length, mix, positionGeometry, sin, step, uniform, uv, vec3, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { BUILDING_STUDY, STUDY_SPARKS as S, STUDY_LIGHTS, type StudyEmitter } from '../data/building-study.ts';
import { camera, scene } from '../render/render.ts';
import { GU } from '../render/uniforms.ts';
import { groundY } from '../world/heights.ts';
import { BLD, type Building } from './buildings.ts';

function lightMaterial(right: ReturnType<typeof basis>, up: ReturnType<typeof basis>) {
  const mat = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const anchor = attribute<'vec4'>('anchor', 'vec4');
  const tint = attribute<'vec4'>('tint', 'vec4');
  const path = attribute<'vec4'>('orbit', 'vec4');
  const t = GU.uTime;
  const halo = step(0.5, path.w);
  const age = fract(t.mul(S.rate).add(tint.w));
  const angle = path.z.add(t.mul(1.25)).add(age.mul(1.7));
  const offset = vec3(cos(angle).mul(path.x), age.mul(path.y), sin(angle).mul(path.x));
  const pulse = sin(t.mul(2.1).add(path.z)).mul(0.16).add(0.84);
  const envelope = mix(sin(age.mul(Math.PI)), pulse, halo);
  const p = positionGeometry;
  const quad = right.mul(p.x).add(up.mul(p.y)).mul(anchor.w).mul(envelope);
  mat.positionNode = anchor.xyz.add(offset).add(quad);
  const radial = length(uv().sub(0.5)).mul(2).oneMinus().max(0);
  const light = mix(radial.pow(3).mul(5), radial.pow(2).mul(S.fade), halo);
  mat.colorNode = vec4(tint.rgb.mul(light).mul(envelope), 1);
  return mat;
}
function basis() {
  return uniform(new THREE.Vector3());
}
function batch() {
  const geo = instancedGeo(new THREE.PlaneGeometry(1, 1));
  const channel = (key: string) => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(4 * S.capacity), 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute(key, a);
    return a;
  };
  const at = channel('anchor');
  const colour = channel('tint');
  const path = channel('orbit');
  const right = basis();
  const up = basis();
  const forward = new THREE.Vector3();
  const mesh = new THREE.Mesh(geo, lightMaterial(right, up));
  mesh.name = 'Building motes';
  mesh.frustumCulled = false;
  geo.instanceCount = 0;
  scene.add(mesh);
  return { geo, mesh, at, colour, path, right, up, forward };
}
const lights = BUILDING_STUDY ? batch() : null;

function emit(b: ReturnType<typeof batch>, start: number, x: number, y: number, z: number, f: StudyEmitter) {
  let n = start;
  const rgb = f[3];
  for (let i = 0; i <= f[7]; i++, n++) {
    const phase = (i * 0.618034) % 1;
    b.at.setXYZW(n, x + f[0], y + f[1], z + f[2], i === 0 ? f[4] : S.diameter * (1 + phase));
    b.colour.setXYZW(n, rgb[0], rgb[1], rgb[2], phase);
    b.path.setXYZW(
      n,
      i === 0 ? 0 : f[5] * Math.sqrt((i * 0.754878) % 1),
      i === 0 ? 0 : f[6],
      i * 2.113,
      i === 0 ? 1 : 0,
    );
  }
  return n;
}

function moved(at: THREE.InstancedBufferAttribute, n: number, x: number, y: number, z: number, f: StudyEmitter) {
  return (
    at.getX(n) !== Math.fround(x + f[0]) ||
    at.getY(n) !== Math.fround(y + f[1]) ||
    at.getZ(n) !== Math.fround(z + f[2]) ||
    at.getW(n) !== Math.fround(f[4])
  );
}

function emitters(building: Building) {
  return building.alive && building.done && building.seen ? STUDY_LIGHTS[building.def.key] : undefined;
}

/** Static anchors only need uploading when the visible emitter list changes. */
export function studyEffects(): void {
  if (!lights) return;
  const b = lights;
  camera.matrixWorld.extractBasis(b.right.value, b.up.value, b.forward);
  let n = 0;
  let dirty = false;
  for (const building of BLD) {
    const list = emitters(building);
    if (!list) continue;
    const x = building.x;
    const y = groundY(x, building.z);
    for (const f of list) {
      if (n + f[7] >= S.capacity) break;
      if (moved(b.at, n, x, y, building.z, f)) {
        n = emit(b, n, x, y, building.z, f);
        dirty = true;
      } else n += 1 + f[7];
    }
  }
  showLights(b, n, dirty);
}

function showLights(b: ReturnType<typeof batch>, n: number, dirty: boolean) {
  b.geo.instanceCount = n;
  b.mesh.visible = n > 0;
  if (!dirty) return;
  uploadFirst(b.at, 4 * n);
  uploadFirst(b.colour, 4 * n);
  uploadFirst(b.path, 4 * n);
}
