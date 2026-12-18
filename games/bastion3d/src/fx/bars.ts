// Per-frame instanced overlays: projectile arrows and stones, unit health bars (camera-facing) and soft blob shadows.
import { instancedGeo, merge, xf } from '@wc3dev/procgeo';
import { aimMatrix, setInstance, showInstances, uploadFirst } from '@wc3dev/render';
import { attribute, length, mix, positionGeometry, smoothstep, step, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { ATTACK_TYPES } from '../data/damage.ts';
import { FLIGHT } from '../data/game.ts';
import type { PaletteDef } from '../data/palette.ts';
import { OVERLAYS } from '../data/view.ts';
import { hexRgb, pal } from '../render/palette.ts';
import { camera, scene } from '../render/render.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { inKnell, stasis } from '../sim/stasis.ts';
import { flightHeight, flightProgress, flightSlope, shownProgress } from '../units/flight.ts';
import { directFlight, isFrostShot, PERCH_SOURCE, RAY, shotKind } from '../units/proj-store.ts';
import { P, PROJ_MAX } from '../units/projectiles.ts';
import { groundY } from '../world/heights.ts';
import { sunFlight } from './awakening-arrows.ts';
import { drawLines } from './line-impact.ts';
import { RITE } from './ritual-batch.ts';
import { TONE } from './ritual-mats.ts';
import { drawShortShots } from './short-shots.ts';
import { beginTraces, trace } from './tracers.ts';

/** Scratch transform for building instance matrices. */

const arrowGeo = merge([
  xf(new THREE.CylinderGeometry(0.018, 0.018, 0.75, 5), [0, 0, 0], [Math.PI / 2, 0, 0]),
  xf(new THREE.ConeGeometry(0.04, 0.12, 5), [0, 0, 0.42], [Math.PI / 2, 0, 0]),
  xf(new THREE.BoxGeometry(0.1, 0.005, 0.14), [0, 0, -0.3]),
]);
const arrowMat = new THREE.MeshStandardNodeMaterial({
  color: new THREE.Color(0.25, 0.17, 0.09),
  roughness: 0.7,
  emissive: new THREE.Color(0.25, 0.12, 0.04),
});
const arrowMesh = new THREE.InstancedMesh(arrowGeo, arrowMat, PROJ_MAX);
arrowMesh.frustumCulled = false;
showInstances(arrowMesh, 0);
scene.add(arrowMesh);

// Silver body and two vanes share a single draw for every ranger.
const steelArrow = new THREE.InstancedMesh(
  merge([
    xf(new THREE.CylinderGeometry(0.021, 0.017, 0.69, 6), [0, 0, -0.05], [Math.PI / 2, 0, 0]),
    xf(new THREE.ConeGeometry(0.061, 0.21, 4), [0, 0, 0.375], [Math.PI / 2, 0, 0]),
    xf(new THREE.BoxGeometry(0.134, 0.008, 0.143), [0, 0, -0.31]),
    xf(new THREE.BoxGeometry(0.008, 0.134, 0.143), [0, 0, -0.31]),
  ]),
  new THREE.MeshStandardNodeMaterial({
    color: 0xd7e9fc,
    roughness: 0.24,
    metalness: 0.78,
    emissive: new THREE.Color(0.3, 0.42, 0.54),
  }),
  PROJ_MAX,
);
steelArrow.frustumCulled = false;
showInstances(steelArrow, 0);
scene.add(steelArrow);

const MAGIC_ATK = ATTACK_TYPES.indexOf('magic');
const ROCK_R = 0.1;

import { SOL } from '../units/units.ts';
import { drawAcid, flushAcid } from './acid.ts';

const rockMesh = new THREE.InstancedMesh(
  new THREE.IcosahedronGeometry(ROCK_R, 1),
  new THREE.MeshStandardNodeMaterial({ color: new THREE.Color(0.32, 0.3, 0.28), roughness: 0.95, flatShading: true }),
  PROJ_MAX,
);
rockMesh.frustumCulled = false;
showInstances(rockMesh, 0);
scene.add(rockMesh);

const firePotGeo = merge([
  new THREE.IcosahedronGeometry(ROCK_R * 1.15, 1),
  xf(new THREE.ConeGeometry(ROCK_R * 0.75, ROCK_R * 1.6, 5), [0, ROCK_R * 1.25, 0]),
]);
const firePotMesh = new THREE.InstancedMesh(
  firePotGeo,
  new THREE.MeshStandardNodeMaterial({
    color: new THREE.Color(0.65, 0.26, 0.08),
    emissive: new THREE.Color(1.4, 0.55, 0.08),
    roughness: 0.6,
  }),
  PROJ_MAX,
);
firePotMesh.frustumCulled = false;
showInstances(firePotMesh, 0);
scene.add(firePotMesh);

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

const icicles = new THREE.InstancedMesh(
  new THREE.OctahedronGeometry(1).scale(0.09, 0.09, 0.52),
  new THREE.MeshStandardNodeMaterial({ color: 0xacebff, emissive: new THREE.Color(0.23, 1.6, 3.5) }),
  PROJ_MAX,
);
icicles.frustumCulled = false;
showInstances(icicles, 0);
scene.add(icicles);
const burning = (i: number): boolean =>
  P.own[i] === PERCH_SOURCE.firebearer || (P.rock[i] === 1 && (P.atk[i] === MAGIC_ATK || P.ember[i] === 1));
/** Draws every projectile along its last step (arrows), as a tumbling boulder (catapult) or a burning pot (firebearer),
 *  extrapolated by `a` (loop alpha) so it lands on time. */
export function projView(a: number): void {
  const out = arrowMesh.instanceMatrix.array as Float32Array;
  let na = 0;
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
    if (sunFlight(i, t, dx, dy, dz)) continue;
    if (fluidBolt(i)) {
      drawAcid(i, x, y, z, t);
      continue;
    }
    if (isFrostShot(i)) {
      drawIceShot(i, ni++, dx, dy, dz);
      continue;
    }
    const fire = burning(i);
    traceShot(i, dy, fire);
    if (fire) setInstance(firePotMesh, nf++, x, y, z, t * 14, P.scale[i]);
    else if (P.rock[i] === 1) setInstance(rockMesh, nr++, x, y, z, t * 12, P.scale[i]);
    else if (shotKind(i) === RAY.steel)
      aimMatrix(steelArrow.instanceMatrix.array as Float32Array, ns++ * 16, x, y, z, dx, dy, dz, P.scale[i]);
    else if (shotKind(i) !== RAY.sniper)
      aimMatrix(out, na++ * 16, x, y, z, dx, flightSlope(t, P.arc[i], dy, directFlight(i)), dz, P.scale[i]);
  }
  drawLines(a);
  flushAcid();
  showInstances(icicles, ni);
  showInstances(arrowMesh, na);
  showInstances(steelArrow, ns);
  showInstances(rockMesh, nr);
  showInstances(firePotMesh, nf);
}

const { bar: BAR, blob: BLOB } = OVERLAYS;
const HPB_MAX = BAR.max;
/** Added to a construction bar's fill (fills are 0..1, so anything past 1.5 marks it). */
const BUILD_FILL = 2;
const BAR_H = BAR.h;
const hpAt = new THREE.InstancedBufferAttribute(new Float32Array(HPB_MAX * 4), 4).setUsage(THREE.DynamicDrawUsage);
const hpFill = new THREE.InstancedBufferAttribute(new Float32Array(HPB_MAX), 1).setUsage(THREE.DynamicDrawUsage);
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
hpGeo.setAttribute('aBar', hpAt);
hpGeo.setAttribute('aFill', hpFill);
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
  const a = hpAt.array as Float32Array;
  const o = hpN * 4;
  a[o] = x;
  a[o + 1] = y;
  a[o + 2] = z;
  a[o + 3] = w;
  (hpFill.array as Float32Array)[hpN++] = build ? BUILD_FILL + f : f;
}
export function hpEnd(): void {
  hpGeo.instanceCount = hpN;
  hpMesh.visible = hpN > 0;
  uploadFirst(hpAt, hpN * 4);
  uploadFirst(hpFill, hpN);
}

/** Soft blob shadows under units (ground them where the shadow map is coarse). */
const BLOB_MAX = BLOB.max;
function blobMat(): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  const d = length(uv().sub(0.5)).mul(2);
  m.colorNode = vec4(0, 0, 0, smoothstep(BLOB.core, 1, d).oneMinus().mul(BLOB.dark));
  return m;
}
const blobMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), blobMat(), BLOB_MAX);
blobMesh.frustumCulled = false;
showInstances(blobMesh, 0);
blobMesh.renderOrder = 1;
scene.add(blobMesh);
let blobN = 0;
export function blobBegin(): void {
  blobN = 0;
}
export function blobPush(x: number, gy: number, z: number, r: number): void {
  if (blobN >= BLOB_MAX) return;
  setInstance(blobMesh, blobN++, x, gy + BLOB.y, z, 0, r * 2, 1, r * 2);
}
export function blobEnd(): void {
  showInstances(blobMesh, blobN);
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
