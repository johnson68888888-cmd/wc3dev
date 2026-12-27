// Per-frame instanced overlays: projectile arrows and stones, unit health bars (camera-facing) and soft blob shadows.

import { instancedGeo } from '@wc3dev/procgeo';
import { aimMatrix, setInstance, showInstances, uploadFirst } from '@wc3dev/render';
import { attribute, length, mix, positionGeometry, smoothstep, step, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { ATTACK_TYPES } from '../data/damage.ts';
import { FLIGHT } from '../data/game.ts';
import type { PaletteDef } from '../data/palette.ts';
import { SHOTS } from '../data/shots.ts';
import { OVERLAYS } from '../data/view.ts';
import type { default as Volley } from '../legion/fort-volley.d.mts';
import fortPresentation from '../legion/fort-volley.mjs';
import { hexRgb, pal } from '../render/palette.ts';
import { prop } from '../render/prop.ts';
import { camera, scene } from '../render/render.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { inKnell, stasis } from '../sim/stasis.ts';
import { flightHeight, flightProgress, flightSlope, shownProgress } from '../units/flight.ts';
import { directFlight, fortShot, isFrostShot, PERCH_SOURCE, RAY, shotKind } from '../units/proj-store.ts';
import { P, PROJ_MAX } from '../units/projectiles.ts';
import { groundY } from '../world/heights.ts';
import { sunFlight } from './awakening-arrows.ts';
import { drawLines } from './line-impact.ts';
import { RITE } from './ritual-batch.ts';
import { TONE } from './ritual-mats.ts';
import { drawShortShots } from './short-shots.ts';
import { beginTraces, trace } from './tracers.ts';

const volley: typeof Volley = fortPresentation;
const isBolt = (i: number): boolean => P.scale[i] === Math.fround(SHOTS.bolt.scale) && P.spd[i] === SHOTS.bolt.spd;

/** The source arrow points down, the heavy bolt up and the frost dart diagonally. Aim matrices point along +Z. */
function missile(name: string, size: number, angle: number, glow: THREE.Color, metalness = 0): THREE.InstancedMesh {
  const { geo, mat } = prop(name, size);
  geo.rotateX(angle);
  const finish = new THREE.MeshStandardNodeMaterial({
    map: mat.map,
    roughness: metalness ? 0.32 : 0.82,
    metalness,
    emissive: glow,
  });
  const mesh = new THREE.InstancedMesh(geo, finish, PROJ_MAX);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  showInstances(mesh, 0);
  scene.add(mesh);
  return mesh;
}
const arrowMesh = missile('fieldArrow', 0.91, -Math.PI / 2, new THREE.Color(0.16, 0.075, 0.018));
const steelArrow = missile('fieldArrow', 0.91, -Math.PI / 2, new THREE.Color(0.32, 0.46, 0.63), 0.7);
const boltMesh = missile('siegeBolt', 0.91, Math.PI / 2, new THREE.Color(0.1, 0.075, 0.05), 0.65);

const MAGIC_ATK = ATTACK_TYPES.indexOf('magic');
const ROCK_R = 0.1;

import { SOL } from '../units/units.ts';
import { drawAcid, flushAcid } from './acid.ts';

const rockMesh = missile('siegeStone', ROCK_R * 2, 0, new THREE.Color(0));
const firePotMesh = missile('siegeStone', ROCK_R * 2.3, 0, new THREE.Color(1.4, 0.55, 0.08));
const tip = { x: 0, y: 0, z: 0, t: 0 };
function locate(i: number, dx: number, dy: number, dz: number, a: number, held: boolean): void {
  if (held) {
    RITE.star.face(P.x[i], P.y[i], P.z[i], 0.27, 0.78, TONE.gilt);
    tip.x = P.x[i];
    tip.y = P.y[i];
    tip.z = P.z[i];
    tip.t = P.t[i];
    return;
  }
  const step = flightProgress(0, P.spd[i], Math.hypot(dx, dz), 1 / SIM_HZ);
  const t = shownProgress(P.t[i], step, a);
  tip.x = P.sx[i] + dx * t;
  tip.y = P.sy[i] + flightHeight(t, P.arc[i], dy, directFlight(i));
  tip.z = P.sz[i] + dz * t;
  tip.t = t;
}

const icicles = missile('frostDart', 0.75, -Math.atan(0.97), new THREE.Color(0.16, 0.96, 1.84));
const isPot = (i: number, fire: boolean): boolean => fire && P.ember[i] !== 2;
const burning = (i: number): boolean =>
  P.own[i] === PERCH_SOURCE.firebearer || (P.rock[i] === 1 && (P.atk[i] === MAGIC_ATK || P.ember[i] !== 0));
function specialFlight(i: number, dx: number, dy: number, dz: number): boolean {
  if (fortShot(P.own[i])) return volley.flight(i, tip.t);
  if (sunFlight(i, tip.t, dx, dy, dz)) return true;
  if (!fluidBolt(i)) return false;
  drawAcid(i, tip.x, tip.y, tip.z, tip.t);
  return true;
}
/** Draws every projectile along its last step (arrows), as a tumbling boulder (catapult) or a burning pot (firebearer),
 *  extrapolated by `a` (loop alpha) so it lands on time. */
export function projView(a: number): void {
  const out = arrowMesh.instanceMatrix.array as Float32Array;
  let na = 0;
  let nb = 0;
  const bolts = boltMesh.instanceMatrix.array as Float32Array;
  let ns = 0;
  let nr = 0;
  let nf = 0;
  let ni = 0;

  const field = stasis();
  beginTraces();
  drawShortShots();
  for (let i = 0; i < P.n; i++) {
    const dx = P.tx[i] - P.sx[i];
    const dy = groundY(P.tx[i], P.tz[i]) + FLIGHT.hitY - P.sy[i];
    const dz = P.tz[i] - P.sz[i];
    locate(i, dx, dy, dz, a, inKnell(field, P.x[i], P.z[i]));
    const { t, x, y, z } = tip;
    if (specialFlight(i, dx, dy, dz)) continue;
    if (isFrostShot(i)) {
      drawIceShot(i, ni++, dx, dy, dz);
      continue;
    }
    const fire = burning(i);
    traceShot(i, dy, fire);
    if (isPot(i, fire)) setInstance(firePotMesh, nf++, x, y, z, t * 14, P.scale[i]);
    else if (P.rock[i] === 1) setInstance(rockMesh, nr++, x, y, z, t * 12, P.scale[i]);
    else if (shotKind(i) === RAY.steel)
      aimMatrix(steelArrow.instanceMatrix.array as Float32Array, ns++ * 16, x, y, z, dx, dy, dz, P.scale[i]);
    else if (isBolt(i)) aimMatrix(bolts, nb++ * 16, x, y, z, dx, flightSlope(t, P.arc[i], dy, false), dz, P.scale[i]);
    else if (shotKind(i) !== RAY.sniper)
      aimMatrix(out, na++ * 16, x, y, z, dx, flightSlope(t, P.arc[i], dy, directFlight(i)), dz, P.scale[i]);
  }
  volley.end();
  drawLines(a);
  flushAcid();
  showInstances(icicles, ni);
  showInstances(arrowMesh, na);
  showInstances(steelArrow, ns);
  showInstances(boltMesh, nb);
  showInstances(rockMesh, nr);
  showInstances(firePotMesh, nf);
}

const { bar: BAR, blob: BLOB } = OVERLAYS;
const HPB_MAX = BAR.max;
/** Added to a construction bar's fill (fills are 0..1, so anything past 1.5 marks it). */
const BUILD_FILL = 2;
const BAR_H = BAR.h;
// Match the indirect horde's interleaved rows so both draws reuse the pipeline warmed at load.
const hpRows = new THREE.InstancedInterleavedBuffer(new Float32Array(HPB_MAX * 5), 5);
const uRight = uniform(new THREE.Vector3(1, 0, 0));
const uUp = uniform(new THREE.Vector3(0, 1, 0));
const uLow = uniform(new THREE.Vector3());
const uHigh = uniform(new THREE.Vector3());
let barPalette: PaletteDef | null = null;

/** Bar (x, y, z, width) facing the camera; black border, palette low-to-high fill, dark remainder. A fill pushed as
 *  BUILD_FILL + f is a construction bar: the same bar in the build colour. */
function hpMat(): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest: false, fog: false });
  const at = attribute<'vec4'>('aBar', 'vec4');
  const raw = attribute<'float'>('aFill', 'float');
  const build = step(BUILD_FILL - 0.5, raw);
  const f = raw.sub(build.mul(BUILD_FILL));
  const p = positionGeometry;
  m.positionNode = at.xyz.add(uRight.mul(p.x.mul(at.w))).add(uUp.mul(p.y.mul(BAR_H)));
  const px = uv().mul(vec2(at.w, BAR_H));
  const b = BAR.border;
  const edge = step(px.x, b)
    .add(step(at.w.sub(b), px.x))
    .add(step(px.y, b))
    .add(step(BAR_H - b, px.y));
  const full = mix(mix(uLow, uHigh, smoothstep(BAR.lowAt, BAR.highAt, f)), vec3(...BAR.build), build);
  const col = mix(vec3(...BAR.empty), full, step(uv().x, f));
  m.colorNode = vec4(col.mul(step(edge, 0)), BAR.alpha);
  return m;
}
const hpGeo = instancedGeo(new THREE.PlaneGeometry(1, 1));
hpGeo.setAttribute('aBar', new THREE.InterleavedBufferAttribute(hpRows, 4, 0));
hpGeo.setAttribute('aFill', new THREE.InterleavedBufferAttribute(hpRows, 1, 4));
const hpMesh = new THREE.Mesh(hpGeo, hpMat());
hpMesh.frustumCulled = false;
hpMesh.renderOrder = 10;
scene.add(hpMesh);
let hpN = 0;
const _z = new THREE.Vector3();
export function hpBegin(): void {
  hpN = 0;
  camera.matrixWorld.extractBasis(uRight.value, uUp.value, _z);
  const p = pal();
  if (p !== barPalette) {
    barPalette = p;
    uLow.value.fromArray(hexRgb(p.barLow));
    uHigh.value.fromArray(hexRgb(p.barHigh));
  }
}
/** One camera-facing bar filled to f (0..1); `build`: a construction bar (build colour, not hp colours). */
export function hpPush(x: number, y: number, z: number, w: number, f: number, build = false): void {
  if (hpN >= HPB_MAX) return;
  const a = hpRows.array;
  const o = hpN++ * hpRows.stride;
  a[o] = x;
  a[o + 1] = y;
  a[o + 2] = z;
  a[o + 3] = w;
  a[o + 4] = build ? BUILD_FILL + f : f;
}
export function hpEnd(): void {
  hpGeo.instanceCount = hpN;
  hpMesh.visible = hpN > 0;
  uploadFirst(hpRows, hpN * hpRows.stride);
}

/** Soft blob shadows under units (ground them where the shadow map is coarse). */
const BLOB_MAX = BLOB.max;
function blobMat(): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  const at = attribute<'vec4'>('aBlob', 'vec4');
  m.positionNode = at.xyz.add(positionGeometry.mul(at.w));
  const d = length(uv().sub(0.5)).mul(2);
  m.colorNode = vec4(0, 0, 0, smoothstep(BLOB.core, 1, d).oneMinus().mul(BLOB.dark));
  return m;
}
// A horizontal disc only needs a centre and diameter, even on a map with 20,000 shadows.
const disc = instancedGeo(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
const centres = new Float32Array(BLOB_MAX * 4);
const blobAt = new THREE.InstancedBufferAttribute(centres, 4);
disc.setAttribute('aBlob', blobAt);
const blobMesh = new THREE.Mesh(disc, blobMat());
blobMesh.frustumCulled = false;
disc.instanceCount = 0;
blobMesh.renderOrder = 1;
scene.add(blobMesh);
/** Materials and camera uniforms are shared with the indirect horde. */
export const crowdOverlays = { hpMesh, blobMesh };
let blobN = 0;
export function blobBegin(): void {
  blobN = 0;
}
export function blobPush(x: number, gy: number, z: number, r: number): void {
  if (blobN >= BLOB_MAX) return;
  const o = blobN++ * 4;
  centres[o] = x;
  centres[o + 1] = gy + BLOB.y;
  centres[o + 2] = z;
  centres[o + 3] = r * 2;
}
export function blobEnd(): void {
  disc.instanceCount = blobN;
  blobMesh.visible = blobN > 0;
  uploadFirst(blobAt, blobN * 4);
}

function drawIceShot(i: number, ni: number, dx: number, dy: number, dz: number): void {
  const { x, y, z, t } = tip;
  aimMatrix(
    icicles.instanceMatrix.array as Float32Array,
    ni * 16,
    x,
    y,
    z,
    dx,
    flightSlope(t, P.arc[i], dy, false),
    dz,
    1,
  );
}

function traceShot(i: number, dy: number, fire: boolean): void {
  const { t, x, y, z } = tip;
  if (fire || !P.rock[i]) trace(i, t, x, y, z, dy, fire);
}

function fluidBolt(i: number): boolean {
  if (P.own[i] === PERCH_SOURCE.acid) return true;
  if (P.own[i] < 0 || P.atk[i] !== MAGIC_ATK || P.rock[i]) return false;
  const owner = SOL[P.own[i]];
  return owner?.id === P.oid[i] && owner.def.key === 'priest';
}
