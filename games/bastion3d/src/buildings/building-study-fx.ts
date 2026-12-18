// Building effects: one batch of depth-tested halos and rising motes, even while play is paused.
import { instancedGeo } from '@wc3dev/procgeo';
import { uploadFirst } from '@wc3dev/render';
import {
  abs,
  attribute,
  cos,
  float,
  fract,
  length,
  mix,
  positionGeometry,
  sin,
  step,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { FOUNTAIN } from '../data/building-flow.ts';
import {
  BUILDING_ASSETS,
  MILL_VENTS,
  STUDY_SPARKS as S,
  STUDY_LIGHTS,
  type StudyEmitter,
} from '../data/building-study.ts';
import { CAMP_LIGHTS, LANDMARK_LIGHTS } from '../data/landmark-fx.ts';
import { towerLift } from '../data/shots.ts';
import { inView } from '../render/in-view.ts';
import { camera, scene } from '../render/render.ts';
import { GU } from '../render/uniforms.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { G } from '../sim/game-state.ts';
import { groundY } from '../world/heights.ts';
import { BLD, type Building } from './buildings.ts';

// Type zero follows the orbit, one is a stationary glow, two to four are spray, smoke and bubbles.
function particles(path: THREE.Node<'vec4'>, seed: THREE.Node<'float'>) {
  const t = GU.uTime;
  const halo = step(0.5, abs(path.w.sub(1))).oneMinus();
  const spray = step(0.5, abs(path.w.sub(2))).oneMinus();
  const smoke = step(0.5, abs(path.w.sub(3))).oneMinus();
  const bubble = step(3.5, path.w);
  const flight = path.y
    .mul(8 / FOUNTAIN.gravity)
    .max(0.0001)
    .sqrt();
  const rate = mix(float(S.rate).add(bubble.mul(0.87)), flight.reciprocal(), spray);
  const age = fract(t.mul(rate).add(seed));
  const angle = path.z.add(
    t
      .mul(1.25)
      .add(age.mul(1.7))
      .mul(spray.add(bubble.mul(0.84)).oneMinus()),
  );
  const arc = age.mul(age.oneMinus()).mul(4);
  const height = path.y.mul(mix(age, arc, spray));
  const drift = GU.uWindDir.mul(GU.uWindAmp.add(0.52)).mul(age.pow(2)).mul(smoke);
  const radius = path.x.mul(mix(float(1), age, spray.add(smoke)));
  const horizontal = vec2(cos(angle), sin(angle)).mul(radius).add(drift);
  const offset = vec3(horizontal.x, height, horizontal.y);
  const pulse = sin(t.mul(2.1).add(path.z)).mul(0.16).add(0.84);
  const fade = mix(sin(age.mul(Math.PI)), age.oneMinus().mul(0.85).add(0.08), smoke);
  const envelope = mix(fade, pulse, halo);
  const size = mix(envelope, age.mul(0.84).add(0.16), smoke);
  return { offset, halo, smoke, bubble, size, envelope };
}

function lightMaterial(right: ReturnType<typeof basis>, up: ReturnType<typeof basis>) {
  const mat = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    fog: false,
  });
  const anchor = attribute<'vec4'>('anchor', 'vec4');
  const tint = attribute<'vec4'>('tint', 'vec4');
  const path = attribute<'vec4'>('orbit', 'vec4');
  const { offset, halo, smoke, bubble, size, envelope } = particles(path, tint.w);
  const p = positionGeometry;
  const quad = right.mul(p.x).add(up.mul(p.y)).mul(anchor.w).mul(size);
  mat.positionNode = anchor.xyz.add(offset).add(quad);
  const radial = length(uv().sub(0.5)).mul(2).oneMinus().max(0);
  const light = mix(radial.pow(3).mul(5), radial.pow(2).mul(S.fade), halo);
  const rim = abs(radial.sub(0.24)).mul(5.3).oneMinus().max(0);
  const glint = length(uv().sub(vec2(0.36, 0.71)))
    .mul(4.8)
    .oneMinus()
    .max(0)
    .pow(2);
  const ring = rim.mul(uv().y.mul(0.17).add(0.032)).add(glint.mul(0.9));
  const alpha = smoke.mul(envelope).mul(radial.pow(2)).mul(0.26);
  const shine = mix(light, ring, bubble).mul(envelope);
  mat.colorNode = vec4(tint.rgb.mul(mix(shine, alpha, smoke)), alpha);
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
  return { geo, mesh, at, colour, path, right, up, forward, n: 0, dirty: false };
}
const lights = BUILDING_ASSETS ? batch() : null;

const paths = { spray: 2, smoke: 3, bubble: 4 } as const;

function emit(b: ReturnType<typeof batch>, start: number, x: number, y: number, z: number, f: StudyEmitter) {
  let n = start;
  const rgb = f[3];
  const mode = f[8] ? paths[f[8]] : 0;
  const diameter = f[8] === 'smoke' ? 0.65 : f[8] === 'spray' ? 0.027 : S.diameter;
  for (let i = 0; i <= f[7]; i++, n++) {
    const phase = (i * 0.618034) % 1;
    b.at.setXYZW(n, x + f[0], y + f[1], z + f[2], i === 0 ? f[4] : diameter * (1 + phase));
    b.colour.setXYZW(n, rgb[0], rgb[1], rgb[2], phase);
    b.path.setXYZW(
      n,
      i === 0 ? 0 : f[5] * Math.sqrt((i * 0.754878) % 1),
      i === 0 ? 0 : f[6],
      i * 2.113,
      i === 0 ? 1 : mode,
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
  return building.alive && building.done && building.seen && inView(building.x, building.z, building.def.w + 4)
    ? building.def.key === 'saw' && building.lv > 1
      ? MILL_VENTS[building.lv - 2]
      : STUDY_LIGHTS[building.def.key]
    : undefined;
}

type ViewOf = (b: Building) => { top: THREE.Group | null } | undefined;
const shift = new THREE.Vector3();
function anchorOffset(building: Building, f: StudyEmitter, view: ViewOf): THREE.Vector3 {
  if (building.def.key === 'tower') return shift.set(0, towerLift(building.lv), 0);
  if (f !== STUDY_LIGHTS.ballista?.[0]) return shift.set(0, 0, 0);
  const top = view(building)?.top;
  if (!top) return shift.set(0, 0, 0);
  shift.set(f[0], f[1], f[2]).applyMatrix4(top.matrix);
  return shift.set(shift.x - f[0], shift.y - f[1], shift.z - f[2]);
}

function append(b: ReturnType<typeof batch>, x: number, y: number, z: number, f: StudyEmitter): void {
  if (b.n + f[7] >= S.capacity) return;
  if (moved(b.at, b.n, x, y, z, f)) {
    b.n = emit(b, b.n, x, y, z, f);
    b.dirty = true;
  } else b.n += 1 + f[7];
}
function landmarks(b: ReturnType<typeof batch>): void {
  const sites = LAYER.doc?.sites;
  if (!sites) return;
  for (let i = 0; i < sites.length; i++) {
    const key = sites[i].appearance ?? sites[i].kind;
    if (key !== 'shrine' && key !== 'beacon' && key !== 'cache') continue;
    if (key === 'cache' && G.scn.own[i]) continue;
    const { x, z } = LAYER.sites[i];
    if (!inView(x, z, 6)) continue;
    const y = groundY(x, z);
    for (const f of LANDMARK_LIGHTS[key]) append(b, x, y, z, f);
  }
}
function camps(b: ReturnType<typeof batch>): void {
  for (const camp of G.camps) {
    if (!camp.left || !inView(camp.x, camp.z, 4)) continue;
    const y = groundY(camp.x, camp.z);
    for (const f of CAMP_LIGHTS[camp.tier]) append(b, camp.x, y, camp.z, f);
  }
}

/** Static anchors only need uploading when the visible emitter list changes. */
export function studyEffects(view: ViewOf): void {
  if (!lights) return;
  const b = lights;
  camera.matrixWorld.extractBasis(b.right.value, b.up.value, b.forward);
  b.n = 0;
  b.dirty = false;
  landmarks(b);
  camps(b);
  for (const building of BLD) {
    const list = emitters(building);
    if (!list) continue;
    const x = building.x;
    const y = groundY(x, building.z);
    for (const f of list) {
      const { x: dx, y: dy, z: dz } = anchorOffset(building, f, view);
      append(b, x + dx, y + dy, building.z + dz, f);
    }
  }
  showLights(b, b.n, b.dirty);
}

function showLights(b: ReturnType<typeof batch>, n: number, dirty: boolean) {
  b.geo.instanceCount = n;
  b.mesh.visible = n > 0;
  if (!dirty) return;
  uploadFirst(b.at, 4 * n);
  uploadFirst(b.colour, 4 * n);
  uploadFirst(b.path, 4 * n);
}
