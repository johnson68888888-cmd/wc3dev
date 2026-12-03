// grid, ground, forests, props, territory texture.
import './bake.js'; // legacy: keeps the old file evaluation order until sim / render are split (migration step 3)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, fbm3, noise3, rng, smooth, TAU } from '@wc3dev/core';
import { blobGeo, lumpy, merge, tubeGeo, V3 } from '@wc3dev/procgeo';
import { GU, NOISE, surfMat } from './util.js';
import { renderer, scene } from './render.js';
import { BAKE_LIB, bakePass, bakeTarget, triMat, TX } from './bake.js';
export const N = 192,
  HALF = 96,
  NN = N * N;
export const gBlock = new Uint8Array(NN); // 0 free, 1 tree, 2 building
export const gBld = new Int32Array(NN).fill(-1); // building id on the cell
export const gClaim = new Int32Array(NN).fill(-1); // tree cell claimed by sawmill id
const cellX = (x) => Math.floor(x + HALF),
  cellZ = (z) => Math.floor(z + HALF);
export const cellIdx = (x, z) => {
  const ix = Math.floor(x + HALF),
    iz = Math.floor(z + HALF);
  return ix < 0 || iz < 0 || ix >= N || iz >= N ? -1 : iz * N + ix;
};
export const cx2w = (i) => i - HALF + 0.5;
export const inMap = (ix, iz) => ix >= 0 && iz >= 0 && ix < N && iz < N;
export const blockedAt = (x, z) => {
  const c = cellIdx(x, z);
  return c < 0 || gBlock[c] !== 0;
};

export const M = {
  flesh: surfMat({
    a: [0.15, 0.17, 0.135],
    b: [0.11, 0.1, 0.11],
    c: [0.18, 0.14, 0.075],
    d: [0.025, 0.02, 0.018],
    ns: 2.0,
    bump: 0.014,
    rough: 0.58,
    cc: 0.2,
    ccr: 0.5,
    sheen: 0.6,
    sheenColor: 0x3c4a33,
    defs: ['VEINS'],
    vein: [0.05, 0.09, 0.04],
    glow: [0.35, 1.0, 0.25],
    glowBase: 0.1,
    glowGain: 2.4,
  }),
  bone: surfMat({
    a: [0.5, 0.45, 0.35],
    b: [0.36, 0.31, 0.23],
    c: [0.24, 0.18, 0.11],
    d: [0.05, 0.035, 0.02],
    ns: 3.0,
    bump: 0.006,
    rough: 0.5,
    defs: ['CRACKS'],
    cmix: 0.5,
  }),
  horn: surfMat({
    a: [0.035, 0.03, 0.028],
    b: [0.07, 0.06, 0.05],
    c: [0.16, 0.13, 0.1],
    d: [0.008, 0.006, 0.005],
    ns: 4.0,
    bump: 0.004,
    rough: 0.3,
    cc: 0.7,
    ccr: 0.25,
    cmix: 0.4,
  }),
  metal: surfMat({
    a: [0.3, 0.29, 0.28],
    b: [0.18, 0.17, 0.16],
    c: [0.26, 0.09, 0.03],
    d: [0.03, 0.015, 0.01],
    ns: 5.0,
    bump: 0.008,
    rough: 0.32,
    metal: 1.0,
    defs: ['METAL'],
    cmix: 0,
    world: true,
  }),
  metalL: surfMat({
    a: [0.3, 0.29, 0.28],
    b: [0.18, 0.17, 0.16],
    c: [0.26, 0.09, 0.03],
    d: [0.03, 0.015, 0.01],
    ns: 5.0,
    bump: 0.008,
    rough: 0.32,
    metal: 1.0,
    defs: ['METAL'],
    cmix: 0,
  }),
  mouth: surfMat({
    a: [0.2, 0.02, 0.025],
    b: [0.09, 0.005, 0.01],
    c: [0.28, 0.05, 0.04],
    d: [0.02, 0, 0],
    ns: 4,
    bump: 0.01,
    rough: 0.25,
    cc: 1.0,
    ccr: 0.15,
    defs: ['GLOWALL'],
    glow: [0.25, 1.0, 0.2],
    glowBase: 0.0,
    glowGain: 0.6,
  }),
  dark: surfMat({
    a: [0.02, 0.018, 0.015],
    b: [0.01, 0.008, 0.007],
    c: [0.03, 0.02, 0.01],
    d: [0, 0, 0],
    ns: 6,
    bump: 0.004,
    rough: 0.7,
  }),
  rock: triMat(TX.rock, { scale: 0.7, rough: [0.7, 1.0], nstr: 1.2, tint: [0.95, 0.95, 0.95] }),
  wood: triMat(TX.timber, { scale: 0.9, rough: [0.55, 0.95], tint: [1.05, 1.0, 0.95] }),
  bark: triMat(TX.bark, { scale: 0.8, rough: [0.7, 1.0], nstr: 1.3 }),
  planks: triMat(TX.planks, { scale: 0.62, rough: [0.45, 0.95], nstr: 1.2 }),
  stone: triMat(TX.bricks, { scale: 0.55, rough: [0.6, 1.0], nstr: 1.4 }),
  plaster: triMat(TX.plaster, { scale: 0.42, rough: [0.7, 1.0], nstr: 1.0 }),
  thatch: triMat(TX.thatch, { scale: 0.55, rough: [0.8, 1.0], nstr: 1.5 }),
  tiles: triMat(TX.shingles, { scale: 0.55, rough: [0.4, 0.9], nstr: 1.4 }),
  cloth: surfMat({
    a: [0.35, 0.05, 0.03],
    b: [0.22, 0.03, 0.02],
    c: [0.12, 0.05, 0.03],
    d: [0.04, 0.01, 0.005],
    ns: 5,
    bump: 0.006,
    rough: 0.9,
    cmix: 0.4,
    side: THREE.DoubleSide,
    world: true,
  }),
  burlap: surfMat({
    a: [0.3, 0.24, 0.15],
    b: [0.22, 0.17, 0.1],
    c: [0.15, 0.11, 0.06],
    d: [0.05, 0.04, 0.02],
    ns: 9,
    bump: 0.008,
    rough: 0.95,
    cmix: 0.3,
  }),
  eye: new THREE.MeshBasicMaterial({ color: new THREE.Color(7.0, 2.4, 0.4) }),
  gem: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 4.0, 0.5) }),
  coal: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.0, 0.8, 0.12) }),
  window: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.1, 0.35) }),
  pus: new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0.06, 0.12, 0.03),
    emissive: new THREE.Color(0.35, 1.0, 0.2),
    emissiveIntensity: 1,
    roughness: 0.12,
    clearcoat: 1,
    clearcoatRoughness: 0.1,
  }),
};

// ---------------------------------------------------------------- ground
// splat map (world-mapped, baked once on the GPU): r grass, g mud, b cobble/road, a macro variation
const SPLAT_N = 1024,
  SPLAT_W = 480;
const splatRT = bakeTarget(SPLAT_N, false);
splatRT.texture.wrapS = splatRT.texture.wrapT = THREE.ClampToEdgeWrapping;
bakePass(
  splatRT,
  BAKE_LIB +
    `varying vec2 vUv; void main(){
  vec2 p = vUv * ${SPLAT_W}.0 - ${SPLAT_W / 2}.0;
  float g = smoothstep(-0.12, 0.28, fbm(vec3(p*0.03, 1.0)) + 0.25*fbm(vec3(p*0.11, 4.0)));
  float mud = smoothstep(0.28, 0.5, fbm(vec3(p*0.04 + 11.0, 2.0)) + 0.15*fbm(vec3(p*0.2, 6.0)));
  float d = length(p), road = 0.0;
  for (int k = 0; k < 4; k++){
    float a = 0.6 + 0.785 + float(k)*1.5708; vec2 dir = vec2(cos(a), sin(a));
    float along = dot(p, dir), perp = dot(p, vec2(-dir.y, dir.x)) + 3.0*sin(along*0.055 + float(k)*2.0);
    float w = 1.0 + 0.4*fbm(vec3(p*0.1, float(k)));
    road = max(road, (1.0 - smoothstep(w, w + 1.4, abs(perp))) * smoothstep(0.0, 4.0, along) * (1.0 - smoothstep(80.0, 98.0, along)));
  }
  float plaza = 1.0 - smoothstep(5.0, 7.0, d + 1.5*fbm(vec3(p*0.25, 7.0)));
  float cob = max(plaza, road * (1.0 - smoothstep(9.0, 20.0, d + 4.0*fbm(vec3(p*0.2, 3.0)))));
  g *= (1.0 - road*0.95) * (1.0 - plaza);
  mud *= (1.0 - cob) * (1.0 - road*0.4);
  gl_FragColor = vec4(g, mud, cob, fbm(vec3(p*0.015, 9.0))*0.5 + 0.5);
}`,
);
const splatCPU = new Uint8Array(SPLAT_N * SPLAT_N * 4);
renderer.readRenderTargetPixels(splatRT, 0, 0, SPLAT_N, SPLAT_N, splatCPU);
function splatAt(x, z, ch) {
  const u = clamp(Math.floor(((x + SPLAT_W / 2) / SPLAT_W) * SPLAT_N), 0, SPLAT_N - 1),
    v = clamp(Math.floor(((z + SPLAT_W / 2) / SPLAT_W) * SPLAT_N), 0, SPLAT_N - 1);
  return splatCPU[(v * SPLAT_N + u) * 4 + ch] / 255;
}
// site map (CPU, 1 texel per cell): r trampled ground around buildings, g contact AO (buildings + trees, blurred), b forest floor
const siteData = new Uint8Array(NN * 4);
const siteTex = new THREE.DataTexture(siteData, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
siteTex.magFilter = siteTex.minFilter = THREE.LinearFilter;
siteTex.needsUpdate = true;
const _sA = new Float32Array(NN),
  _sB = new Float32Array(NN);
function blurInto(src, dst, r) {
  // separable box blur, radius r cells
  for (let z = 0; z < N; z++) {
    let acc = 0;
    for (let x = -r; x <= r; x++) acc += src[z * N + clamp(x, 0, N - 1)];
    for (let x = 0; x < N; x++) {
      _sB[z * N + x] = acc / (2 * r + 1);
      acc += src[z * N + Math.min(x + r + 1, N - 1)] - src[z * N + Math.max(x - r, 0)];
    }
  }
  for (let x = 0; x < N; x++) {
    let acc = 0;
    for (let z = -r; z <= r; z++) acc += _sB[clamp(z, 0, N - 1) * N + x];
    for (let z = 0; z < N; z++) {
      dst[z * N + x] = acc / (2 * r + 1);
      acc += _sB[Math.min(z + r + 1, N - 1) * N + x] - _sB[Math.max(z - r, 0) * N + x];
    }
  }
}
const _site = [new Float32Array(NN), new Float32Array(NN), new Float32Array(NN)];
let siteForest = null;
export function siteUpdate(blds = []) {
  if (!siteForest) {
    for (let c = 0; c < NN; c++) _sA[c] = gBlock[c] === 1 ? 1 : 0;
    siteForest = new Float32Array(NN);
    blurInto(_sA, siteForest, 2);
  }
  // trampled: building cells and a ring around non-wall buildings
  _sA.fill(0);
  for (const b of blds) {
    if (!b.alive) continue;
    const r = b.def.wall ? 0 : 2,
      w = b.def.w,
      ix0 = Math.floor(b.x + HALF - w / 2),
      iz0 = Math.floor(b.z + HALF - w / 2);
    for (let dz = -r; dz < w + r; dz++)
      for (let dx = -r; dx < w + r; dx++) {
        const x = ix0 + dx,
          z = iz0 + dz;
        if (inMap(x, z)) _sA[z * N + x] = Math.max(_sA[z * N + x], dx >= 0 && dz >= 0 && dx < w && dz < w ? 1 : 0.75);
      }
  }
  blurInto(_sA, _site[0], 1);
  for (let c = 0; c < NN; c++) _sA[c] = gBlock[c] !== 0 ? 1 : 0;
  blurInto(_sA, _site[1], 1);
  for (let c = 0; c < NN; c++) {
    const k = c * 4;
    siteData[k] = Math.min(255, _site[0][c] * 255);
    siteData[k + 1] = Math.min(255, _site[1][c] * 300);
    siteData[k + 2] = Math.min(255, siteForest[c] * 300);
    siteData[k + 3] = 255;
  }
  siteTex.needsUpdate = true;
}
const groundGeo = new THREE.PlaneGeometry(480, 480, 300, 300);
groundGeo.rotateX(-Math.PI / 2);
const groundH = (x, z) => {
  const e = Math.max(Math.abs(x), Math.abs(z));
  return 0.06 * fbm3(x * 0.4, 0, z * 0.4, 2) + smooth(100, 170, e) * (fbm3(x * 0.02, 5, z * 0.02, 3) * 14 + 7);
};
{
  const p = groundGeo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, groundH(p.getX(i), p.getZ(i)));
  groundGeo.computeVertexNormals();
  groundGeo.deleteAttribute('uv');
}
const GROUND_U = {
  tSplat: { value: splatRT.texture },
  tSite: { value: siteTex },
  tDirtA: { value: TX.dirt.alb },
  tDirtN: { value: TX.dirt.nrm },
  tGrassA: { value: TX.grass.alb },
  tGrassN: { value: TX.grass.nrm },
  tMudA: { value: TX.mud.alb },
  tMudN: { value: TX.mud.nrm },
  tCobA: { value: TX.cobble.alb },
  tCobN: { value: TX.cobble.nrm },
  tForA: { value: TX.forest.alb },
  tForN: { value: TX.forest.nrm },
};
const groundMat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
groundMat.onBeforeCompile = (sh) => {
  Object.assign(sh.uniforms, GROUND_U, GU);
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vGP;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  sh.fragmentShader = sh.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
    ${NOISE}
    uniform sampler2D tSplat; uniform sampler2D tSite; uniform sampler2D tDirtA; uniform sampler2D tDirtN; uniform sampler2D tGrassA; uniform sampler2D tGrassN;
    uniform sampler2D tMudA; uniform sampler2D tMudN; uniform sampler2D tCobA; uniform sampler2D tCobN; uniform sampler2D tForA; uniform sampler2D tForN;
    uniform float uTime; uniform vec4 uImp[4]; uniform sampler2D uTerr; uniform float uShowTerr;
    varying vec3 vGP; vec3 gN; float gR; float gImpGlow = 0.0; float gTerrLine = 0.0;
    float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y)*p3.z); }
    float voronoiEdge(vec2 p){ vec2 n = floor(p), f = fract(p); vec2 mr; float md = 8.0;
      for (int j=-1;j<=1;j++) for (int i=-1;i<=1;i++){ vec2 g = vec2(float(i),float(j)); vec2 o = vec2(hash12(n+g), hash12(n+g+17.0)); vec2 r = g + o - f; float d = dot(r,r); if (d<md){ md=d; mr=r; } }
      md = 8.0; for (int j=-1;j<=1;j++) for (int i=-1;i<=1;i++){ vec2 g = vec2(float(i),float(j)); vec2 o = vec2(hash12(n+g), hash12(n+g+17.0)); vec2 r = g + o - f; if (dot(mr-r,mr-r) > 0.00001) md = min(md, dot(0.5*(mr+r), normalize(r-mr))); }
      return md; }
    // blend the next layer in using its height (sharper, more natural transitions)
    void layer(inout vec4 acc, inout vec4 accN, vec4 a, vec4 n, float w){
      float t = clamp((w - 0.5)*2.6 + (a.a - acc.a)*1.6 + 0.5, 0.0, 1.0) * step(0.001, w);
      acc = mix(acc, a, t); accN = mix(accN, n, t);
    }`,
    )
    .replace(
      '#include <map_fragment>',
      `{
      vec2 xz = vGP.xz;
      vec4 sp = texture2D(tSplat, (xz + 240.0) / 480.0);
      vec4 st = texture2D(tSite, (xz + 96.0) / 192.0);
      float inMapE = 1.0 - smoothstep(94.0, 98.0, max(abs(xz.x), abs(xz.y)));
      float forestW = mix(1.0, st.b, inMapE);
      float wear = st.r * inMapE;
      // two scales of dirt and grass, rotated, blended by a macro noise to hide tiling
      vec2 u1 = xz*0.27, u2 = mat2(0.8, -0.6, 0.6, 0.8)*xz*0.083 + 0.31;
      float mb = 0.3 + 0.4*sp.a;
      vec4 dA = mix(texture2D(tDirtA, u1), texture2D(tDirtA, u2), mb), dN = mix(texture2D(tDirtN, u1), texture2D(tDirtN, u2), mb);
      vec2 g1 = xz*0.21, g2 = mat2(0.6, 0.8, -0.8, 0.6)*xz*0.071 + 0.7;
      vec4 gA = mix(texture2D(tGrassA, g1), texture2D(tGrassA, g2), mb), gNn = mix(texture2D(tGrassN, g1), texture2D(tGrassN, g2), mb);
      vec4 acc = dA, accN = dN;
      layer(acc, accN, gA, gNn, sp.r * (1.0 - wear) * (1.0 - forestW*0.7));
      layer(acc, accN, texture2D(tForA, xz*0.23), texture2D(tForN, xz*0.23), smoothstep(0.15, 0.6, forestW) * (1.0 - wear));
      layer(acc, accN, texture2D(tMudA, xz*0.19), texture2D(tMudN, xz*0.19), max(sp.g, wear*0.35*(1.0 - sp.b)));
      layer(acc, accN, texture2D(tCobA, xz*0.55), texture2D(tCobN, xz*0.55), sp.b);
      vec3 col = acc.rgb*acc.rgb * (0.82 + 0.36*sp.a);
      col *= mix(1.0, 0.45, st.g * inMapE);                       // contact shadow / AO around buildings and trees
      gR = accN.a; vec3 tn = accN.xyz*2.0 - 1.0; tn.xy *= 1.2;
      gN = vec3(tn.x, tn.z, tn.y);
      // ground impacts (boss slam cracks)
      for (int i = 0; i < 4; i++) {
        vec4 im = uImp[i]; float age = uTime - im.z;
        if (age > 0.0 && age < 14.0) {
          vec2 d2 = xz - im.xy; float d = length(d2); float R = min(age*25.0, 1.0) * 5.5 * im.w;
          float mask = 1.0 - smoothstep(R*0.55, R, d); float ang = atan(d2.y, d2.x);
          float rl = abs(snoise(vec3(ang*2.2, d*0.25, im.x*3.1))); float radial = 1.0 - smoothstep(0.0, 0.05 + d*0.012, rl);
          float vor = voronoiEdge(xz*1.6 + im.xy); float cell = (1.0 - smoothstep(0.0, 0.07, vor)) * (1.0 - smoothstep(0.0, 2.4, d));
          float crk = max(radial, cell) * mask; float fade = 1.0 - smoothstep(9.0, 14.0, age);
          col = mix(col, vec3(0.008, 0.006, 0.005), crk*0.9*fade); col *= 1.0 - 0.4*(1.0 - smoothstep(0.0, 2.2, d))*fade*mask;
          gImpGlow += crk * exp(-age*0.7) * fade;
        }
      }
      float terr = texture2D(uTerr, (xz + 96.0) / 192.0).r;
      col = mix(col, col*vec3(0.75, 1.0, 1.45) + vec3(0.0, 0.012, 0.03), smoothstep(0.3, 0.55, terr) * uShowTerr);
      gTerrLine = smoothstep(0.3, 0.45, terr) * smoothstep(0.6, 0.45, terr) * uShowTerr;
      col *= mix(0.55, 1.0, inMapE);
      diffuseColor.rgb *= col;
    }`,
    )
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(0.55 + 0.45*gR, 0.2, 1.0);')
    .replace(
      '#include <normal_fragment_maps>',
      `{
      vec3 wn = normalize((vec4(normal, 0.0) * viewMatrix).xyz);   // view -> world (inverse of rotation)
      vec3 nw = normalize(vec3(gN.x + wn.x, wn.y * gN.y, gN.z + wn.z));
      normal = normalize((viewMatrix * vec4(nw, 0.0)).xyz);
    }`,
    )
    .replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(4.0, 1.3, 0.25) * gImpGlow + vec3(0.25, 0.6, 1.4) * gTerrLine;',
    );
};
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.receiveShadow = true;
scene.add(ground);
// territory texture (R8, 1 texel per cell)
export const terrData = new Uint8Array(NN);
export const terrTex = new THREE.DataTexture(terrData, N, N, THREE.RedFormat, THREE.UnsignedByteType);
terrTex.magFilter = THREE.LinearFilter;
terrTex.minFilter = THREE.LinearFilter;
terrTex.needsUpdate = true;
GU.uTerr.value = terrTex;

// ---------------------------------------------------------------- forests
export const WORLD_SEED = 2026;
const trees = []; // {x, z, c, kind, s, rot}
function genForests() {
  const r = rng(WORLD_SEED);
  for (let iz = 0; iz < N; iz++)
    for (let ix = 0; ix < N; ix++) {
      const x = cx2w(ix),
        z = cx2w(iz),
        d = Math.hypot(x, z),
        e = Math.max(Math.abs(x), Math.abs(z));
      const f = fbm3(x * 0.042 + 31, 0, z * 0.042 - 17, 4) + 0.12 * noise3(x * 0.15, 3, z * 0.15);
      let th = 0.16 - 0.1 * smooth(30, 60, d); // a bit denser farther out
      if (d < 21)
        th = 9; // clear camp area
      else if (d < 32) th += (32 - d) * 0.02;
      let tree = f > th;
      if (!tree && d > 24 && r() < 0.012) tree = true; // lone trees
      if (e > HALF - 3.5) tree = true; // map border forest
      if (tree) {
        const c = iz * N + ix;
        gBlock[c] = 1;
        trees.push({
          x: x + (r() - 0.5) * 0.5,
          z: z + (r() - 0.5) * 0.5,
          c,
          kind: r() < 0.82 ? 0 : 1,
          s: 0.62 + r() * 0.48,
          rot: r() * TAU,
        });
      }
    }
  // guaranteed wood near the camp: four groves 22-28 m out
  for (let k = 0; k < 4; k++) {
    const a = (k * TAU) / 4 + 0.6,
      cx = Math.cos(a) * 25,
      cz = Math.sin(a) * 25;
    for (let iz = -4; iz <= 4; iz++)
      for (let ix = -4; ix <= 4; ix++) {
        if (ix * ix + iz * iz > 14 + r() * 6) continue;
        const c = cellIdx(cx + ix, cz + iz);
        if (c < 0 || gBlock[c]) continue;
        gBlock[c] = 1;
        trees.push({
          x: cx2w(c % N) + (r() - 0.5) * 0.5,
          z: cx2w((c / N) | 0) + (r() - 0.5) * 0.5,
          c,
          kind: r() < 0.85 ? 0 : 1,
          s: 0.62 + r() * 0.45,
          rot: r() * TAU,
        });
      }
  }
}
genForests();

siteUpdate();
// ---------------------------------------------------------------- trees: bark trunks + alpha-tested branch cards
function pineGeos(seed, whorls = 9) {
  const r = rng(seed),
    pos = [],
    nrm = [],
    uv = [],
    idx = [];
  const H = 0.75 + whorls * 0.56;
  function card(ox, oy, oz, ang, L, W, droop, tilt = 0) {
    const dx = Math.cos(ang),
      dz = Math.sin(ang),
      px = -dz,
      pz = dx,
      base = pos.length / 3;
    for (let i = 0; i <= 3; i++) {
      const t = i / 3,
        along = 0.05 + t * L,
        y = oy - droop * t * t * L + tilt * t * L;
      for (let j = 0; j <= 2; j++) {
        const s = (j / 2 - 0.5) * W,
          cup = Math.abs(s) * 0.28;
        pos.push(ox + dx * along + px * s, y + cup, oz + dz * along + pz * s);
        const n = new V3(dx * (0.35 + t), 1.0, dz * (0.35 + t)).normalize();
        nrm.push(n.x, n.y, n.z);
        uv.push(t, j / 2);
      }
    }
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 2; j++) {
        const a = base + i * 3 + j;
        idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4);
      }
  }
  function vcard(ang, y0, h, W) {
    // vertical card for the top shoot
    const dx = Math.cos(ang),
      dz = Math.sin(ang),
      base = pos.length / 3;
    for (let i = 0; i <= 2; i++)
      for (let j = 0; j <= 1; j++) {
        const s = (j - 0.5) * W * (1 - (i / 2) * 0.4);
        pos.push(dx * s, y0 + (i / 2) * h, dz * s);
        const n = new V3(dx * 0.4, 1.0, dz * 0.4).normalize();
        nrm.push(n.x, n.y, n.z);
        uv.push(0.35 + (i / 2) * 0.6, j);
      }
    for (let i = 0; i < 2; i++) {
      const a = base + i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  for (let w = 0; w < whorls; w++) {
    const f = w / whorls,
      y = 0.75 + w * 0.56 + (r() - 0.5) * 0.12,
      L = 2.05 * (1 - f) ** 0.9 + 0.3;
    const k = Math.max(4, 7 - Math.floor(w / 2)),
      off = r() * TAU;
    for (let i = 0; i < k; i++) {
      const a = off + (i / k) * TAU + (r() - 0.5) * 0.4,
        LL = L * (0.8 + r() * 0.35);
      card(0, y, 0, a, LL, LL * 0.72 + 0.2, 0.18 + r() * 0.16, 0.05);
      if (w < whorls - 2) card(0, y + 0.22, 0, a + Math.PI / k, LL * 0.62, LL * 0.5 + 0.15, 0.35, 0.12);
    }
  }
  vcard(0.3, H - 0.25, 0.75, 0.5);
  vcard(0.3 + Math.PI / 2, H - 0.25, 0.75, 0.5);
  const fol = new THREE.BufferGeometry();
  fol.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  fol.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  fol.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  fol.setIndex(idx);
  const trunk = tubeGeo(
    [
      [0, -0.3, 0],
      [0.04, H * 0.5, 0],
      [0, H + 0.2, 0],
    ],
    (t) => 0.2 * (1 - t) + 0.03,
    { tub: 5, rad: 7, lump: 0.08, cap0: false },
  );
  return { fol, trunk, H };
}
function deadTreeGeo() {
  const r = rng(77),
    parts = [];
  function br(base, dir, len, rad, depth) {
    const pts = [base.clone()];
    let p = base.clone();
    const d = dir.clone();
    for (let i = 1; i <= 3; i++) {
      d.add(new V3((r() - 0.5) * 0.6, (r() - 0.5) * 0.2, (r() - 0.5) * 0.6)).normalize();
      p = p.clone().addScaledVector(d, len / 3);
      pts.push(p);
    }
    parts.push(
      tubeGeo(
        pts.map((v) => v.toArray()),
        (t) => rad * (1 - t * 0.75),
        { tub: 6, rad: depth === 0 ? 8 : 5, lump: 0.15, freq: 3, cap0: depth > 0 },
      ),
    );
    if (depth < 2) {
      const c = new THREE.CatmullRomCurve3(pts);
      for (let i = 0; i < 3; i++) {
        const t = 0.5 + r() * 0.45;
        br(
          c.getPointAt(t),
          d
            .clone()
            .add(new V3((r() - 0.5) * 1.8, r() * 0.5, (r() - 0.5) * 1.8))
            .normalize(),
          len * 0.55,
          rad * (1 - t * 0.7) * 0.7,
          depth + 1,
        );
      }
    }
  }
  br(new V3(0, -0.3, 0), new V3(0, 1, 0), 4.5, 0.28, 0);
  return merge(parts);
}
const SWAY_GLSL = `
  { vec3 ip = instanceMatrix[3].xyz; float hgt = max(transformed.y - 1.0, 0.0);
    transformed.x += sin(uTime*1.1 + ip.x*0.21 + ip.z*0.17) * 0.025 * hgt;
    transformed.z += cos(uTime*0.9 + ip.x*0.13) * 0.018 * hgt; }`;
function foliageMat(T) {
  const m = new THREE.MeshStandardMaterial({
    map: T.alb,
    alphaTest: 0.5,
    side: THREE.DoubleSide,
    roughness: 0.82,
    alphaToCoverage: true,
  });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = GU.uTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + SWAY_GLSL);
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <map_fragment>',
        `
      vec4 tc = texture2D(map, vMapUv);
      float mipK = max(0.0, log2(max(fwidth(vMapUv.x), fwidth(vMapUv.y)) * 512.0));
      float A = (tc.a * (1.0 + 0.3*mipK) - 0.42) / max(fwidth(tc.a), 0.0001) + 0.5;
      diffuseColor *= vec4(tc.rgb*tc.rgb, clamp(A, 0.0, 1.0));
      diffuseColor.rgb *= mix(0.5, 1.2, smoothstep(0.0, 0.9, vMapUv.x));`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(0.16, 0.24, 0.16) * smoothstep(0.3, 1.0, vMapUv.x);',
      );
  };
  m.customProgramCacheKey = () => 'foliage';
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: T.alb, alphaTest: 0.5 });
  d.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = GU.uTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + SWAY_GLSL);
  };
  d.customProgramCacheKey = () => 'foliageDepth';
  m.userData.depth = d;
  return m;
}
const folMat = foliageMat(TX.needles);
const treeMeshes = [];
function instTrees(geo, mat, list, shadow, depth, tint) {
  const im = new THREE.InstancedMesh(geo, mat, list.length),
    dummy = new THREE.Object3D(),
    c = new THREE.Color();
  if (depth) im.customDepthMaterial = depth;
  im.castShadow = shadow;
  im.receiveShadow = true;
  list.forEach((t, i) => {
    dummy.position.set(t.x, groundH(t.x, t.z), t.z);
    dummy.rotation.set(0, t.rot, 0);
    dummy.scale.setScalar(t.s);
    dummy.updateMatrix();
    im.setMatrixAt(i, dummy.matrix);
    if (tint) {
      const v = 0.8 + 0.4 * ((t.rot * 7.31) % 1);
      c.setRGB(v * (0.9 + 0.25 * ((t.rot * 3.7) % 1)), v, v * 0.9);
      im.setColorAt(i, c);
    }
  });
  im.computeBoundingSphere();
  scene.add(im);
  treeMeshes.push(im);
  return im;
}
{
  const pines = trees.filter((t) => t.kind === 0),
    dead = trees.filter((t) => t.kind === 1);
  const G1 = pineGeos(11),
    G2 = pineGeos(23, 8);
  const half = [pines.filter((_, i) => i % 2 === 0), pines.filter((_, i) => i % 2 === 1)];
  [G1, G2].forEach((G, k) => {
    instTrees(G.fol, folMat, half[k], true, folMat.userData.depth, true);
    instTrees(G.trunk, M.bark, half[k], true);
  });
  instTrees(deadTreeGeo(), M.bark, dead, true);
  // distant ring of pines outside the playable map (no shadows, cheaper version)
  const r = rng(99),
    ring = [];
  for (let i = 0; i < 2600; i++) {
    const a = r() * TAU,
      d = 100 + r() * 70,
      x = Math.cos(a) * d * 1.15,
      z = Math.sin(a) * d * 1.15;
    if (Math.max(Math.abs(x), Math.abs(z)) < 99) continue;
    ring.push({ x, z, s: 0.8 + r() * 0.7, rot: r() * TAU });
  }
  const G3 = pineGeos(37, 7);
  instTrees(G3.fol, folMat, ring, false, null, true);
  instTrees(G3.trunk, M.bark, ring, false);
}
// rocks lying around (decoration only)
{
  const r = rng(WORLD_SEED + 5),
    rockGeo = blobGeo(lumpy(1, 0.6, 0.9, 0.35, 1.3, 3), 20, 14),
    dummy = new THREE.Object3D();
  const im = new THREE.InstancedMesh(rockGeo, M.rock, 320);
  im.castShadow = true;
  im.receiveShadow = true;
  let n = 0;
  for (let i = 0; i < 3000 && n < 320; i++) {
    const x = (r() - 0.5) * 186,
      z = (r() - 0.5) * 186;
    if (Math.hypot(x, z) < 12 || splatAt(x, z, 2) > 0.3) continue;
    const s = 0.12 + r() * r() * 0.9;
    dummy.position.set(x, -s * 0.3, z);
    dummy.rotation.set(r(), r() * 6, r());
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    im.setMatrixAt(n++, dummy.matrix);
  }
  im.count = n;
  scene.add(im);
}
// ---------------------------------------------------------------- grass tufts (alpha cards, hidden where buildings trample the ground)
const grassMat = new THREE.MeshStandardMaterial({
  map: TX.blades.alb,
  alphaTest: 0.45,
  side: THREE.DoubleSide,
  roughness: 0.9,
  alphaToCoverage: true,
});
grassMat.onBeforeCompile = (sh) => {
  sh.uniforms.uTime = GU.uTime;
  sh.uniforms.tSite = { value: siteTex };
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nuniform float uTime; uniform sampler2D tSite;')
    .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      { vec3 ip = instanceMatrix[3].xyz; vec4 st = texture2D(tSite, (ip.xz + 96.0) / 192.0);
        float keep = 1.0 - smoothstep(0.25, 0.55, st.r); transformed.y *= keep; transformed.xz *= step(0.01, keep);
        float h = uv.y; transformed.x += sin(uTime*1.7 + ip.x*0.3 + ip.z*0.2) * 0.09 * h * h; transformed.z += cos(uTime*1.3 + ip.x*0.2) * 0.06 * h * h; }`,
    );
  sh.fragmentShader = sh.fragmentShader.replace(
    '#include <map_fragment>',
    `
    vec4 tc = texture2D(map, vMapUv); diffuseColor *= vec4(tc.rgb*tc.rgb, tc.a); diffuseColor.rgb *= mix(0.45, 1.0, vMapUv.y);`,
  );
};
grassMat.customProgramCacheKey = () => 'grass';
{
  const q = [],
    W = 0.75,
    Hh = 0.55;
  for (let k = 0; k < 3; k++) {
    const g = new THREE.PlaneGeometry(W, Hh);
    g.translate(0, Hh / 2, 0);
    g.rotateY((k * Math.PI) / 3);
    q.push(g);
  }
  const geo = mergeGeometries(q),
    r = rng(5),
    dummy = new THREE.Object3D(),
    c = new THREE.Color(),
    list = [];
  for (let i = 0; i < 160000 && list.length < 60000; i++) {
    const x = (r() - 0.5) * 190,
      z = (r() - 0.5) * 190,
      g = splatAt(x, z, 0),
      cc = cellIdx(x, z);
    if (cc < 0 || gBlock[cc] === 1 || g < 0.3 + r() * 0.5 || splatAt(x, z, 2) > 0.2) continue;
    list.push([x, z, 0.6 + r() * 0.8 * g, r() * TAU]);
  }
  const im = new THREE.InstancedMesh(geo, grassMat, list.length);
  list.forEach(([x, z, s, a], i) => {
    dummy.position.set(x, 0, z);
    dummy.rotation.set(0, a, 0);
    dummy.scale.set(s, s * (0.8 + 0.4 * ((a * 5.3) % 1)), s);
    dummy.updateMatrix();
    im.setMatrixAt(i, dummy.matrix);
    const v = 0.75 + 0.5 * ((a * 3.1) % 1);
    c.setRGB(v * 1.05, v, v * 0.8);
    im.setColorAt(i, c);
  });
  im.receiveShadow = true;
  im.computeBoundingSphere();
  scene.add(im);
}
