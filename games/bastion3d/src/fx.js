// particles, shock rings, debris, projectiles, health bars, flames, synthesized sound.
import './models.js'; // legacy: keeps the old file evaluation order until sim / render are split (migration step 3)
import * as THREE from 'three';
import { lerp, noise3, smooth, TAU } from '@wc3dev/core';
import { blobGeo, lumpy, merge, V3, xf } from '@wc3dev/procgeo';
import { GU, NOISE } from './util.js';
import { _hit, camera, PU, scene } from './render.js';
import { TX } from './bake.js';
import { M } from './world.js';
import { Z, zDamage, zDamageArea } from './zombies.js';
function makePoints(n, color, blending) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3),
    size = new Float32Array(n),
    alpha = new Float32Array(n);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending,
    uniforms: { uColor: { value: color }, uScale: PU.uScale },
    vertexShader: `attribute float aSize; attribute float aAlpha; varying float vA; uniform float uScale;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uScale / max(0.1, -mv.z); vA = aAlpha; }`,
    fragmentShader: `uniform vec3 uColor; varying float vA;
      void main(){ if (vA <= 0.001) discard; float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d); gl_FragColor = vec4(uColor, a*a*vA); }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  scene.add(pts);
  return {
    n,
    geo,
    pos,
    size,
    alpha,
    vel: new Float32Array(n * 3),
    life: new Float32Array(n),
    max: new Float32Array(n),
    s0: new Float32Array(n),
    cur: 0,
    live: 0,
  };
}
export function emit(ps, x, y, z, vx, vy, vz, life, size) {
  const i = ps.cur;
  ps.cur = (ps.cur + 1) % ps.n;
  const k = i * 3;
  ps.pos[k] = x;
  ps.pos[k + 1] = y;
  ps.pos[k + 2] = z;
  ps.vel[k] = vx;
  ps.vel[k + 1] = vy;
  ps.vel[k + 2] = vz;
  ps.life[i] = life;
  ps.max[i] = life;
  ps.s0[i] = size;
  ps.live = ps.n;
}
function stepPoints(ps, dt, { grav = 0, drag = 0, grow = 0, floor = -1e9, fadeIn = 0.1, peak = 1, swirl = 0 }) {
  if (!ps.live) return;
  let live = 0;
  const t = GU.uTime.value;
  for (let i = 0; i < ps.n; i++) {
    if (ps.life[i] <= 0) {
      ps.alpha[i] = 0;
      continue;
    }
    live++;
    ps.life[i] -= dt;
    const k = i * 3;
    if (swirl) {
      ps.vel[k] += Math.sin(t * 2 + i) * dt * swirl;
      ps.vel[k + 2] += Math.cos(t * 1.7 + i) * dt * swirl;
    }
    ps.vel[k + 1] -= grav * dt;
    const dr = Math.exp(-drag * dt);
    ps.vel[k] *= dr;
    ps.vel[k + 1] *= dr;
    ps.vel[k + 2] *= dr;
    ps.pos[k] += ps.vel[k] * dt;
    ps.pos[k + 1] += ps.vel[k + 1] * dt;
    ps.pos[k + 2] += ps.vel[k + 2] * dt;
    if (ps.pos[k + 1] < floor) {
      ps.pos[k + 1] = floor;
      ps.vel[k + 1] *= -0.25;
      ps.vel[k] *= 0.6;
      ps.vel[k + 2] *= 0.6;
    }
    const u = 1 - ps.life[i] / ps.max[i];
    ps.alpha[i] = Math.max(0, peak * Math.min(1, u / fadeIn) * (1 - u));
    ps.size[i] = ps.s0[i] * (1 + grow * u);
  }
  ps.live = live;
  ps.geo.attributes.position.needsUpdate = true;
  ps.geo.attributes.aSize.needsUpdate = true;
  ps.geo.attributes.aAlpha.needsUpdate = true;
}
export const FX = {
  dust: makePoints(2400, new THREE.Vector3(0.1, 0.09, 0.075), THREE.NormalBlending),
  smoke: makePoints(900, new THREE.Vector3(0.05, 0.048, 0.045), THREE.NormalBlending),
  blood: makePoints(2400, new THREE.Vector3(0.05, 0.09, 0.02), THREE.NormalBlending),
  sparks: makePoints(1200, new THREE.Vector3(5.0, 1.6, 0.3), THREE.AdditiveBlending),
  embers: makePoints(700, new THREE.Vector3(3.2, 1.0, 0.18), THREE.AdditiveBlending),
  breath: makePoints(900, new THREE.Vector3(0.35, 1.3, 0.25), THREE.AdditiveBlending),
};
export const R = Math.random;
export function fxDust(x, z, n, spd = 1.5, size = 0.6, life = 1.4) {
  for (let i = 0; i < n; i++) {
    const a = R() * TAU,
      s = spd * (0.4 + R());
    emit(
      FX.dust,
      x + Math.cos(a) * R() * 0.5,
      0.1 + R() * 0.3,
      z + Math.sin(a) * R() * 0.5,
      Math.cos(a) * s,
      0.3 + R() * spd * 0.5,
      Math.sin(a) * s,
      life * (0.6 + R() * 0.8),
      size * (0.6 + R() * 0.8),
    );
  }
}
export function fxBlood(x, y, z, n, spd = 2) {
  for (let i = 0; i < n; i++) {
    const a = R() * TAU,
      s = spd * (0.3 + R());
    emit(FX.blood, x, y, z, Math.cos(a) * s, 1 + R() * spd, Math.sin(a) * s, 0.6 + R() * 0.6, 0.12 + R() * 0.15);
  }
}
export function fxSparks(x, y, z, n, spd = 6) {
  for (let i = 0; i < n; i++) {
    const a = R() * TAU,
      s = spd * (0.3 + R());
    emit(FX.sparks, x, y, z, Math.cos(a) * s, 2 + R() * spd, Math.sin(a) * s, 0.4 + R() * 0.7, 0.05 + R() * 0.07);
  }
}

// shock rings (pool)
const shocks = [];
function makeShock(color, blending, inner) {
  const m = new THREE.Mesh(
    new THREE.CircleGeometry(1, 96).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending,
      uniforms: { uT: { value: 1 }, uC: { value: color } },
      vertexShader: `varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader:
        NOISE +
        `uniform float uT; uniform vec3 uC; varying vec2 vP;
      void main(){ float r = length(vP); float n = snoise(vec3(vP*5.0, uT*3.0))*0.5+0.5;
        float band = smoothstep(${inner.toFixed(2)}, 0.93, r) * smoothstep(1.0, 0.94, r);
        gl_FragColor = vec4(uC, band*(1.0-uT)*(0.55+0.45*n)); }`,
    }),
  );
  m.visible = false;
  m.renderOrder = 2;
  scene.add(m);
  return { m, t: 1, life: 1, size: 10 };
}
for (let i = 0; i < 6; i++)
  shocks.push(
    makeShock(
      i % 2 ? new THREE.Vector3(0.09, 0.08, 0.065) : new THREE.Vector3(2.2, 1.0, 0.35),
      i % 2 ? THREE.NormalBlending : THREE.AdditiveBlending,
      i % 2 ? 0.45 : 0.82,
    ),
  );
let shockI = 0;
export function fxShock(x, z, size, hot = true) {
  for (const s of hot ? [0, 1] : [1]) {
    let k = shockI;
    while (k % 2 !== s) k++;
    const sh = shocks[k % shocks.length];
    shockI = k + 1;
    sh.t = 0;
    sh.size = size * (s ? 0.75 : 1);
    sh.life = s ? 1.5 : 0.7;
    sh.m.position.set(x, s ? 0.1 : 0.06, z);
    sh.m.visible = true;
  }
}
const flashLights = [0, 1, 2].map(() => {
  const L = new THREE.PointLight(0xff7a30, 0, 16, 2);
  scene.add(L);
  return L;
});
let flashI = 0;
export function fxFlash(x, y, z, power) {
  const L = flashLights[flashI++ % 3];
  L.position.set(x, y, z);
  L.intensity = power;
}

// debris rocks / splinters
const DEB = 120,
  debrisMesh = new THREE.InstancedMesh(blobGeo(lumpy(1, 0.7, 0.9, 0.4, 2), 10, 8), M.rock, DEB);
debrisMesh.castShadow = true;
debrisMesh.frustumCulled = false;
scene.add(debrisMesh);
const debris = Array.from({ length: DEB }, () => ({
  p: new V3(),
  v: new V3(),
  r: new V3(),
  w: new V3(),
  s: 0,
  life: 0,
}));
let debI = 0;
export function fxDebris(x, z, n, spd = 6, size = 0.15) {
  for (let i = 0; i < n; i++) {
    const d = debris[debI++ % DEB],
      a = R() * TAU,
      s = 2 + R() * spd;
    d.p.set(x + Math.cos(a) * 0.6, 0.3, z + Math.sin(a) * 0.6);
    d.v.set(Math.cos(a) * s, 4 + R() * 7, Math.sin(a) * s);
    d.r.set(R() * 6, R() * 6, R() * 6);
    d.w.set(R() * 10 - 5, R() * 10 - 5, R() * 10 - 5);
    d.s = size * (0.4 + R() * R() * 1.6);
    d.life = 5 + R() * 2;
  }
}
export const _dummy = new THREE.Object3D();

// ground impact (cracks) - 4 slots in the ground shader
let impI = 0;
export function fxCrack(x, z, strength = 1) {
  GU.uImp.value[impI].set(x, z, GU.uTime.value, strength);
  impI = (impI + 1) % 4;
}

// projectiles
const PROJ_MAX = 600;
const arrowGeo = merge([
  xf(new THREE.CylinderGeometry(0.018, 0.018, 0.75, 5), [0, 0, 0], [Math.PI / 2, 0, 0]),
  xf(new THREE.ConeGeometry(0.04, 0.12, 5), [0, 0, 0.42], [Math.PI / 2, 0, 0]),
  xf(new THREE.BoxGeometry(0.1, 0.005, 0.14), [0, 0, -0.3]),
]);
const arrowMesh = new THREE.InstancedMesh(
  arrowGeo,
  new THREE.MeshStandardMaterial({
    color: new THREE.Color(0.25, 0.17, 0.09),
    roughness: 0.7,
    emissive: new THREE.Color(0.25, 0.12, 0.04),
  }),
  PROJ_MAX,
);
arrowMesh.frustumCulled = false;
arrowMesh.count = 0;
scene.add(arrowMesh);
export const projs = []; // {x,y,z, tx,ty,tz, zi, zid, spd, arc, t, dist, dmg, splash, sx,sy,sz, scale, src}
export function fireProj(sx, sy, sz, zi, dmg, o = {}) {
  if (projs.length >= PROJ_MAX) return;
  const tx = Z.x[zi],
    tz = Z.z[zi],
    ty = 1.0,
    dist = Math.hypot(tx - sx, tz - sz) + 0.01;
  projs.push({
    sx,
    sy,
    sz,
    tx,
    ty,
    tz,
    zi,
    zid: Z.id[zi],
    spd: o.spd ?? 38,
    arc: o.arc ?? Math.min(2.5, dist * 0.08),
    t: 0,
    dist,
    dmg,
    splash: o.splash ?? 0,
    scale: o.scale ?? 1,
    x: sx,
    y: sy,
    z: sz,
  });
  if (o.sound !== false) Snd.twang(o.scale > 1.5 ? 1 : 0.35);
}
/** Projectiles are simulation (they deal damage); called from simStep, not from stepFx. */
export function stepProjs(dt) {
  let n = 0;
  for (let i = projs.length - 1; i >= 0; i--) {
    const p = projs[i];
    if (p.zi < Z.n && Z.id[p.zi] === p.zid && Z.state[p.zi] < 2) {
      p.tx = Z.x[p.zi];
      p.tz = Z.z[p.zi];
    }
    const d = Math.hypot(p.tx - p.sx, p.tz - p.sz) + 0.01;
    p.t += (dt * p.spd) / Math.max(d, 1);
    const t = Math.min(1, p.t),
      ox = p.x,
      oy = p.y,
      oz = p.z;
    p.x = lerp(p.sx, p.tx, t);
    p.z = lerp(p.sz, p.tz, t);
    p.y = lerp(p.sy, p.ty, t) + p.arc * Math.sin(Math.PI * t);
    if (p.t >= 1) {
      if (p.splash > 0) {
        zDamageArea(p.x, p.z, p.splash, p.dmg);
        fxDust(p.x, p.z, 10, 2.5, 0.7);
        fxSparks(p.x, 0.5, p.z, 12, 5);
        fxShock(p.x, p.z, p.splash * 1.6, true);
        fxFlash(p.x, 1, p.z, 25);
        Snd.thump(0.35);
      } else if (p.zi < Z.n && Z.id[p.zi] === p.zid && Z.state[p.zi] < 2) zDamage(p.zi, p.dmg, p.x, p.z);
      projs.splice(i, 1);
      continue;
    }
    _dummy.position.set(p.x, p.y, p.z);
    _dummy.lookAt(p.x + (p.x - ox), p.y + (p.y - oy), p.z + (p.z - oz));
    _dummy.scale.setScalar(p.scale);
    _dummy.updateMatrix();
    arrowMesh.setMatrixAt(n++, _dummy.matrix);
  }
  arrowMesh.count = n;
  arrowMesh.instanceMatrix.needsUpdate = true;
}

// health bars: instanced billboards
const HPB_MAX = 400;
const hpGeo = new THREE.PlaneGeometry(1, 1);
const hpFill = new THREE.InstancedBufferAttribute(new Float32Array(HPB_MAX), 1);
hpGeo.setAttribute('aFill', hpFill);
const hpMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  depthTest: false,
  uniforms: { uRight: { value: new V3(1, 0, 0) }, uUp: { value: new V3(0, 1, 0) } },
  vertexShader: `attribute float aFill; uniform vec3 uRight; uniform vec3 uUp; varying vec2 vUv; varying float vF; varying float vW;
    void main(){ vec3 c = (instanceMatrix * vec4(0.0,0.0,0.0,1.0)).xyz; float w = length(instanceMatrix[0].xyz);
      vec3 p = c + uRight * position.x * w + uUp * position.y * 0.16; vUv = uv; vF = aFill; vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
  fragmentShader: `varying vec2 vUv; varying float vF; varying float vW;
    void main(){ vec2 px = vUv * vec2(vW, 0.16); float edge = step(px.x, 0.03) + step(vW - 0.03, px.x) + step(px.y, 0.03) + step(0.13, px.y);
      vec3 col = vUv.x < vF ? mix(vec3(0.9,0.15,0.05), vec3(0.25,0.85,0.2), smoothstep(0.25, 0.6, vF)) : vec3(0.06,0.03,0.03);
      if (edge > 0.0) col = vec3(0.0); gl_FragColor = vec4(col, 0.92); }`,
});
const hpMesh = new THREE.InstancedMesh(hpGeo, hpMat, HPB_MAX);
hpMesh.frustumCulled = false;
hpMesh.count = 0;
hpMesh.renderOrder = 10;
scene.add(hpMesh);
let hpN = 0;
export function hpBegin() {
  hpN = 0;
  camera.matrixWorld.extractBasis(hpMat.uniforms.uRight.value, hpMat.uniforms.uUp.value, _hit);
}
export function hpPush(x, y, z, w, f) {
  if (hpN >= HPB_MAX) return;
  _dummy.position.set(x, y, z);
  _dummy.rotation.set(0, 0, 0);
  _dummy.scale.set(w, 1, 1);
  _dummy.updateMatrix();
  hpMesh.setMatrixAt(hpN, _dummy.matrix);
  hpFill.array[hpN++] = f;
}
export function hpEnd() {
  hpMesh.count = hpN;
  hpMesh.instanceMatrix.needsUpdate = true;
  hpFill.needsUpdate = true;
}

// soft blob shadows under units (grounds them even where the shadow map is coarse)
const BLOB_MAX = 5000;
const blobMesh = new THREE.InstancedMesh(
  new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vUv; void main(){ float d = length(vUv - 0.5)*2.0; gl_FragColor = vec4(0.0, 0.0, 0.0, (1.0 - smoothstep(0.15, 1.0, d))*0.55); }`,
  }),
  BLOB_MAX,
);
blobMesh.frustumCulled = false;
blobMesh.count = 0;
blobMesh.renderOrder = 1;
scene.add(blobMesh);
let blobN = 0;
const blobArr = blobMesh.instanceMatrix.array;
export function blobBegin() {
  blobN = 0;
}
export function blobPush(x, z, r) {
  if (blobN >= BLOB_MAX) return;
  const o = blobN++ * 16;
  blobArr.fill(0, o, o + 16);
  blobArr[o] = r * 2;
  blobArr[o + 5] = 1;
  blobArr[o + 10] = r * 2;
  blobArr[o + 12] = x;
  blobArr[o + 13] = 0.04;
  blobArr[o + 14] = z;
  blobArr[o + 15] = 1;
}
export function blobEnd() {
  blobMesh.count = blobN;
  blobMesh.instanceMatrix.clearUpdateRanges();
  blobMesh.instanceMatrix.addUpdateRange(0, blobN * 16);
  blobMesh.instanceMatrix.needsUpdate = true;
}

// blood decals on the ground (ring buffer, fade out over a minute and a half)
const DECAL_MAX = 900;
const decalBorn = new THREE.InstancedBufferAttribute(new Float32Array(DECAL_MAX).fill(-999), 1);
const decalGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
decalGeo.setAttribute('aBorn', decalBorn);
const decalMesh = new THREE.InstancedMesh(
  decalGeo,
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    fog: true,
    uniforms: { tA: { value: TX.blood.alb }, uTime: GU.uTime, ...THREE.UniformsLib.fog },
    vertexShader: `attribute float aBorn; uniform float uTime; varying vec2 vUv; varying float vA;
#include <fog_pars_vertex>

    void main(){ vUv = uv; float age = uTime - aBorn; vA = smoothstep(0.0, 0.25, age) * (1.0 - smoothstep(60.0, 90.0, age));
      vec4 mvPosition = viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
 }`,
    fragmentShader: `uniform sampler2D tA; varying vec2 vUv; varying float vA;
#include <fog_pars_fragment>

    void main(){ vec4 t = texture2D(tA, vUv); float a = smoothstep(0.3, 0.6, t.a) * vA * 0.85; if (a < 0.01) discard; gl_FragColor = vec4(t.rgb*t.rgb*0.6, a);
#include <fog_fragment>
 }`,
  }),
  DECAL_MAX,
);
decalMesh.frustumCulled = false;
decalMesh.count = DECAL_MAX;
decalMesh.renderOrder = 1;
scene.add(decalMesh);
{
  const m = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < DECAL_MAX; i++) decalMesh.setMatrixAt(i, m);
}
let decalI = 0;
export function fxDecal(x, z, s) {
  const i = decalI++ % DECAL_MAX;
  _dummy.position.set(x, 0.03, z);
  _dummy.rotation.set(0, R() * TAU, 0);
  _dummy.scale.set(s, 1, s * (0.8 + R() * 0.4));
  _dummy.updateMatrix();
  decalMesh.setMatrixAt(i, _dummy.matrix);
  decalMesh.instanceMatrix.needsUpdate = true;
  decalBorn.array[i] = GU.uTime.value;
  decalBorn.needsUpdate = true;
}

// flames (billboards) used by torches and burning buildings
const flameMats = [];
function flameMat(seed) {
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uTime: GU.uTime, uSeed: { value: seed } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader:
      NOISE +
      `uniform float uTime; uniform float uSeed; varying vec2 vUv;
      void main(){ vec2 p = vec2(vUv.x*2.0-1.0, vUv.y);
        float n = fbm(vec3(p.x*2.2, p.y*2.5 - uTime*2.8, uSeed));
        float w = (1.0-p.y)*0.62 + 0.04; float x = abs(p.x + n*0.35*p.y);
        float body = smoothstep(w, w*0.25, x) * smoothstep(1.0, 0.2, p.y + n*0.35) * smoothstep(0.0, 0.12, p.y);
        vec3 col = mix(vec3(1.0,0.18,0.02), vec3(1.0,0.75,0.35), smoothstep(0.3, 0.9, body));
        gl_FragColor = vec4(col*body*5.0, body); }`,
  });
  flameMats.push(m);
  return m;
}
const flames = []; // {mesh, light, base}
export function addFlame(parent, x, y, z, s = 1, light = true) {
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.6 * s, 1.0 * s), flameMat(R() * 10));
  fl.position.set(x, y + 0.45 * s, z);
  parent.add(fl);
  let L = null;
  if (light) {
    L = new THREE.PointLight(0xff7a2e, 18 * s, 16 * s, 2);
    L.position.set(x, y + 0.5 * s, z);
    parent.add(L);
  }
  const f = { mesh: fl, light: L, s, seed: R() * 10 };
  flames.push(f);
  return f;
}
const _wp = new V3();
function stepFlames() {
  const t = GU.uTime.value;
  for (let i = flames.length - 1; i >= 0; i--) {
    const f = flames[i];
    if (!f.mesh.parent) {
      flames.splice(i, 1);
      continue;
    }
    f.mesh.getWorldPosition(_wp);
    f.mesh.rotation.y =
      Math.atan2(camera.position.x - _wp.x, camera.position.z - _wp.z) -
      (f.mesh.parent.rotation ? f.mesh.parent.rotation.y : 0);
    if (f.light) f.light.intensity = 18 * f.s * (0.8 + 0.2 * noise3(t * 7, f.seed, 0));
    if (R() < 0.08)
      emit(
        FX.embers,
        _wp.x + (R() - 0.5) * 0.3,
        _wp.y + 0.3,
        _wp.z + (R() - 0.5) * 0.3,
        (R() - 0.5) * 0.5,
        1 + R() * 1.4,
        (R() - 0.5) * 0.5,
        1.5 + R() * 2,
        0.04 + R() * 0.04,
      );
  }
}

export function stepFx(dt) {
  stepPoints(FX.dust, dt, { grav: 0.5, drag: 1.6, grow: 2.5, floor: 0.05, fadeIn: 0.08, peak: 0.55 });
  stepPoints(FX.smoke, dt, { grav: -0.9, drag: 0.8, grow: 3, fadeIn: 0.15, peak: 0.45, swirl: 0.4 });
  stepPoints(FX.blood, dt, { grav: 12, drag: 0.5, floor: 0.03, fadeIn: 0.02, peak: 0.9 });
  stepPoints(FX.sparks, dt, { grav: 14, drag: 0.6, floor: 0.03, fadeIn: 0.02, peak: 1 });
  stepPoints(FX.embers, dt, { grav: -0.15, drag: 0.4, fadeIn: 0.05, peak: 1, swirl: 0.8 });
  stepPoints(FX.breath, dt, { grav: -0.4, drag: 2.2, grow: 5, fadeIn: 0.1, peak: 0.35 });
  for (const s of shocks)
    if (s.m.visible) {
      s.t += dt / s.life;
      const e = 1 - (1 - Math.min(1, s.t)) ** 3;
      s.m.scale.setScalar(s.size * e + 0.3);
      s.m.material.uniforms.uT.value = Math.min(1, s.t);
      if (s.t >= 1) s.m.visible = false;
    }
  for (const L of flashLights) L.intensity *= Math.exp(-dt * 6);
  for (let i = 0; i < DEB; i++) {
    const d = debris[i];
    if (d.life > 0) {
      d.life -= dt;
      d.v.y -= 16 * dt;
      d.p.addScaledVector(d.v, dt);
      d.r.addScaledVector(d.w, dt);
      if (d.p.y < d.s * 0.5) {
        d.p.y = d.s * 0.5;
        d.v.y *= -0.3;
        d.v.x *= 0.55;
        d.v.z *= 0.55;
        d.w.multiplyScalar(0.6);
      }
      _dummy.position.copy(d.p);
      _dummy.rotation.set(d.r.x, d.r.y, d.r.z);
      _dummy.scale.setScalar(d.s * smooth(0, 1.5, d.life));
    } else _dummy.scale.setScalar(0);
    _dummy.updateMatrix();
    debrisMesh.setMatrixAt(i, _dummy.matrix);
  }
  debrisMesh.instanceMatrix.needsUpdate = true;
  stepFlames();
}

// ---------------------------------------------------------------- sound (synthesized; off until the player turns it on)
export const Snd = {
  ctx: null,
  on: false,
  master: null,
  buf: null,
  last: {},
  init() {
    const c = new AudioContext();
    this.ctx = c;
    this.master = c.createGain();
    this.master.gain.value = 0.7;
    const comp = c.createDynamicsCompressor();
    this.master.connect(comp).connect(c.destination);
    this.buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const w = this.noise(),
      f = c.createBiquadFilter(),
      g = c.createGain(),
      lfo = c.createOscillator(),
      lg = c.createGain();
    f.type = 'bandpass';
    f.frequency.value = 380;
    f.Q.value = 0.6;
    g.gain.value = 0.04;
    lfo.frequency.value = 0.09;
    lg.gain.value = 160;
    lfo.connect(lg).connect(f.frequency);
    w.connect(f).connect(g).connect(this.master);
    w.start();
    lfo.start();
  },
  ok(key, gap) {
    if (!this.on) return false;
    const t = performance.now();
    if (this.last[key] && t - this.last[key] < gap) return false;
    this.last[key] = t;
    return true;
  },
  noise() {
    const s = this.ctx.createBufferSource();
    s.buffer = this.buf;
    s.loop = true;
    return s;
  },
  env(g, t, a, peak, dec) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
  },
  thump(v = 1) {
    if (!this.ok('thump', 60)) return;
    const c = this.ctx,
      t = c.currentTime;
    const o = c.createOscillator(),
      g = c.createGain();
    o.frequency.setValueAtTime(95, t);
    o.frequency.exponentialRampToValueAtTime(28, t + 0.35);
    this.env(g, t, 0.008, 0.9 * v, 0.5);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 0.7);
    const n = this.noise(),
      f = c.createBiquadFilter(),
      g2 = c.createGain();
    f.type = 'lowpass';
    f.frequency.value = 420;
    this.env(g2, t, 0.005, 0.45 * v, 0.25);
    n.connect(f).connect(g2).connect(this.master);
    n.start(t);
    n.stop(t + 0.4);
  },
  twang(v = 0.4) {
    if (!this.ok('twang', 45)) return;
    const c = this.ctx,
      t = c.currentTime;
    const n = this.noise(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    f.type = 'bandpass';
    f.frequency.value = 1800 + Math.random() * 600;
    f.Q.value = 6;
    this.env(g, t, 0.003, 0.25 * v, 0.12);
    n.connect(f).connect(g).connect(this.master);
    n.start(t);
    n.stop(t + 0.2);
  },
  crash() {
    if (!this.ok('crash', 150)) return;
    this.thump(1.2);
    const c = this.ctx,
      t = c.currentTime;
    const n = this.noise(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(2600, t);
    f.frequency.exponentialRampToValueAtTime(300, t + 1.0);
    this.env(g, t, 0.01, 0.7, 1.1);
    n.connect(f).connect(g).connect(this.master);
    n.start(t);
    n.stop(t + 1.3);
  },
  slam() {
    if (!this.ok('slam', 200)) return;
    this.thump(1.8);
    const c = this.ctx,
      t = c.currentTime;
    const n = this.noise(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(2200, t);
    f.frequency.exponentialRampToValueAtTime(200, t + 1.4);
    this.env(g, t, 0.01, 0.9, 1.6);
    n.connect(f).connect(g).connect(this.master);
    n.start(t);
    n.stop(t + 1.8);
    const o = c.createOscillator(),
      g2 = c.createGain();
    o.frequency.value = 38;
    this.env(g2, t, 0.02, 0.7, 1.5);
    o.connect(g2).connect(this.master);
    o.start(t);
    o.stop(t + 1.7);
  },
  groan() {
    if (!this.ok('groan', 900)) return;
    const c = this.ctx,
      t = c.currentTime,
      dur = 0.9 + Math.random() * 0.8,
      f0 = 70 + Math.random() * 60;
    const o = c.createOscillator(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.linearRampToValueAtTime(f0 * 0.7, t + dur);
    f.type = 'bandpass';
    f.frequency.value = 500 + Math.random() * 300;
    f.Q.value = 3;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.08, t + 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f).connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur);
  },
  horn() {
    if (!this.ok('horn', 2000)) return;
    const c = this.ctx,
      t = c.currentTime;
    for (const [f0, v] of [
      [110, 0.25],
      [165, 0.12],
      [220, 0.06],
    ]) {
      const o = c.createOscillator(),
        g = c.createGain(),
        lp = c.createBiquadFilter();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f0 * 0.94, t);
      o.frequency.linearRampToValueAtTime(f0, t + 0.3);
      lp.type = 'lowpass';
      lp.frequency.value = 900;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(v, t + 0.3);
      g.gain.setValueAtTime(v, t + 1.8);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
      o.connect(lp).connect(g).connect(this.master);
      o.start(t);
      o.stop(t + 2.7);
    }
  },
  roar() {
    if (!this.ok('roar', 1500)) return;
    const c = this.ctx,
      t = c.currentTime,
      dur = 1.9;
    const ws = c.createWaveShaper(),
      curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) curve[i] = Math.tanh((i / 512 - 1) * 3.5);
    ws.curve = curve;
    const bp = c.createBiquadFilter();
    bp.type = 'lowpass';
    bp.frequency.setValueAtTime(500, t);
    bp.frequency.linearRampToValueAtTime(1500, t + 0.4);
    bp.frequency.linearRampToValueAtTime(700, t + dur);
    bp.Q.value = 2;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.25);
    g.gain.setValueAtTime(0.5, t + dur - 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    ws.connect(bp).connect(g).connect(this.master);
    const lfo = c.createOscillator(),
      lg = c.createGain();
    lfo.frequency.value = 7;
    lg.gain.value = 6;
    lfo.connect(lg);
    lfo.start(t);
    lfo.stop(t + dur);
    for (const [f0, ty] of [
      [58, 'sawtooth'],
      [87, 'sawtooth'],
      [43, 'square'],
    ]) {
      const o = c.createOscillator();
      o.type = ty;
      o.frequency.setValueAtTime(f0, t);
      o.frequency.linearRampToValueAtTime(f0 * 1.35, t + 0.35);
      o.frequency.linearRampToValueAtTime(f0 * 0.8, t + dur);
      lg.connect(o.frequency);
      const og = c.createGain();
      og.gain.value = 0.25;
      o.connect(og).connect(ws);
      o.start(t);
      o.stop(t + dur);
    }
    const n = this.noise(),
      nf = c.createBiquadFilter(),
      ng = c.createGain();
    nf.type = 'bandpass';
    nf.frequency.value = 900;
    nf.Q.value = 0.7;
    ng.gain.value = 0.6;
    n.connect(nf).connect(ng).connect(ws);
    n.start(t);
    n.stop(t + dur);
  },
};
