// game globals, shared shaders and materials.
import { V3 } from '@wc3dev/procgeo';
import * as THREE from 'three';
export const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const TEST = location.hash.startsWith('#test'),
  TEST_QUICK = location.hash === '#test-quick', // #test-quick skips the performance checks (slow software GL)
  // #nodraw (and #test-quick): frames run logic, camera and HUD but skip GPU drawing; e2e tests on software GL
  NO_DRAW = TEST_QUICK || location.hash === '#nodraw';
// ---------------------------------------------------------------- shared GLSL
export const GU = {
  uTime: { value: 0 },
  uRage: { value: 0 },
  uImp: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, -99, 0)) },
  uTerr: { value: null },
  uShowTerr: { value: 0 },
};
export const NOISE = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+10.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
float fbm(vec3 p){ float a=0.5, s=0.0; for(int i=0;i<4;i++){ s+=a*snoise(p); p=p*2.02+vec3(1.7,9.2,3.1); a*=0.5; } return s; }
vec3 perturbH(vec3 p, vec3 n, float h){
  vec3 dpdx=dFdx(p), dpdy=dFdy(p); float dhdx=dFdx(h), dhdy=dFdy(h);
  vec3 r1=cross(dpdy,n), r2=cross(n,dpdx); float det=dot(dpdx,r1);
  vec3 g=sign(det)*(dhdx*r1+dhdy*r2);
  return normalize(abs(det)*n-g);
}
`;
const SURF_PARS = /* glsl */ `
uniform float uTime; uniform float uRage; uniform vec4 uImp[4];
uniform vec3 uColA; uniform vec3 uColB; uniform vec3 uColC; uniform vec3 uDark; uniform vec3 uVeinBase; uniform vec3 uGlow;
uniform float uCMix; uniform float uDarkMix; uniform float uNS; uniform float uBump; uniform float uGlowBase; uniform float uGlowGain;
#ifdef GROUND
uniform sampler2D uTerr; uniform float uShowTerr;
#endif
varying vec3 vObj;
float gH=0.0; float gCrev=0.0; float gVein=0.0; float gRust=0.0; float gPuddle=0.0; float gImpGlow=0.0; float gTerrLine=0.0;
${NOISE}
vec2 hash2(vec2 p){ p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))); return fract(sin(p)*43758.5453); }
float voronoiEdge(vec2 x){
  vec2 n=floor(x), f=fract(x); vec2 mg=vec2(0.0), mr=vec2(0.0); float md=8.0;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=vec2(float(i),float(j)); vec2 r=g+hash2(n+g)-f; float d=dot(r,r); if(d<md){ md=d; mr=r; mg=g; } }
  md=8.0;
  for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ vec2 g=mg+vec2(float(i),float(j)); vec2 r=g+hash2(n+g)-f; if(dot(mr-r,mr-r)>0.00001) md=min(md,dot(0.5*(mr+r),normalize(r-mr))); }
  return md;
}
`;
const SURF_COLOR = /* glsl */ `
#include <color_fragment>
{
  vec3 P = vObj * uNS;
  float n1 = fbm(P);
  float n2 = fbm(P*3.1 + 7.3);
  float n3 = snoise(P*9.0 + 3.1);
  gCrev = smoothstep(0.05, -0.45, n2);
  vec3 col = mix(uColA, uColB, smoothstep(-0.35, 0.45, n1));
  col = mix(col, uColC, smoothstep(0.25, 0.75, n2) * uCMix);
  col *= 0.9 + 0.2 * n3;
  col = mix(col, uDark, gCrev * uDarkMix);
  gH = n1*0.55 + n2*0.35 + n3*0.1;
  #ifdef VEINS
    float vn = abs(snoise(P*1.4 + vec3(3.0,1.0,7.0)) + 0.5*snoise(P*2.9 + 2.0));
    gVein = (1.0 - smoothstep(0.0, 0.05, vn)) * smoothstep(0.05, 0.5, snoise(P*0.55 + 2.0));
    col = mix(col, uVeinBase, gVein * 0.85);
    gH += gVein * 0.3;
  #endif
  #ifdef CRACKS
    float cn = abs(snoise(P*2.3 + 1.3));
    float crack = 1.0 - smoothstep(0.0, 0.04, cn);
    col = mix(col, uDark, crack * 0.85);
    gH -= crack * 0.35;
  #endif
  #ifdef PLANKS
    float pl = fract(vObj.y * 3.2 + floor(vObj.x*0.7)*0.37);
    float seam = 1.0 - smoothstep(0.0, 0.06, min(pl, 1.0 - pl));
    col = mix(col, uDark, seam * 0.8); gH -= seam * 0.5;
    col *= 0.85 + 0.3 * snoise(vec3(vObj.x*0.3, floor(vObj.y*3.2)*1.7, vObj.z*0.3));
  #endif
  #ifdef THATCH
    float st = snoise(vec3(vObj.x*22.0, vObj.y*3.0, vObj.z*22.0));
    col *= 0.75 + 0.35 * st; gH += st * 0.6;
  #endif
  #ifdef METAL
    gRust = smoothstep(-0.1, 0.35, n1 + 0.3*n2);
    col = mix(col, uColC, gRust);
  #endif
  #ifdef GROUND
    float puddle = smoothstep(0.4, 0.58, fbm(vObj*0.09 + 11.0));
    float grass = smoothstep(-0.1, 0.35, fbm(vObj*0.2 + 4.0)) * (1.0 - puddle);
    float stones = smoothstep(0.62, 0.75, snoise(vObj*1.7)) * (1.0 - puddle);
    col = mix(col, uColC * (0.8 + 0.4*snoise(vObj*6.0)), grass * 0.85);
    col = mix(col, vec3(0.06,0.06,0.058), stones);
    col *= mix(1.0, 0.7, puddle);
    gPuddle = puddle;
    gH += stones*0.7 - puddle*0.08 + grass*0.2*snoise(vObj*14.0);
    for (int i = 0; i < 4; i++) {
      vec4 im = uImp[i];
      float age = uTime - im.z;
      if (age > 0.0 && age < 14.0) {
        vec2 d2 = vObj.xz - im.xy; float d = length(d2);
        float R = min(age*25.0, 1.0) * 5.5 * im.w;
        float mask = 1.0 - smoothstep(R*0.55, R, d);
        float ang = atan(d2.y, d2.x);
        float rl = abs(snoise(vec3(ang*2.2, d*0.25, im.x*3.1)));
        float radial = 1.0 - smoothstep(0.0, 0.05 + d*0.012, rl);
        float vor = voronoiEdge(vObj.xz*1.6 + im.xy);
        float cell = (1.0 - smoothstep(0.0, 0.07, vor)) * (1.0 - smoothstep(0.0, 2.4, d));
        float crk = max(radial, cell) * mask;
        float fade = 1.0 - smoothstep(9.0, 14.0, age);
        col = mix(col, vec3(0.008,0.006,0.005), crk*0.9*fade);
        col *= 1.0 - 0.4*(1.0 - smoothstep(0.0, 2.2, d))*fade*mask;
        gH -= crk*0.9*fade;
        gImpGlow += crk * exp(-age*0.7) * fade;
      }
    }
    vec2 tuv = (vObj.xz + 96.0) / 192.0;
    float terr = texture2D(uTerr, tuv).r;
    col = mix(col, col*vec3(0.75,1.0,1.45) + vec3(0.0,0.012,0.03), smoothstep(0.3, 0.55, terr) * uShowTerr);
    gTerrLine = smoothstep(0.3, 0.45, terr) * smoothstep(0.6, 0.45, terr) * uShowTerr;
    float edge = max(abs(vObj.x), abs(vObj.z));
    col *= mix(1.0, 0.45, smoothstep(95.0, 99.0, edge));
  #endif
  diffuseColor.rgb *= col;
}
`;
export function surfMat(o) {
  const m = new THREE.MeshPhysicalMaterial({
    roughness: o.rough ?? 0.6,
    metalness: o.metal ?? 0,
    clearcoat: o.cc ?? 0,
    clearcoatRoughness: o.ccr ?? 0.4,
    sheen: o.sheen ?? 0,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color(o.sheenColor ?? 0x445533),
    side: o.side ?? THREE.FrontSide,
    transparent: !!o.transparent,
    opacity: o.opacity ?? 1,
    depthWrite: o.transparent ? false : true,
  });
  m.defines = {};
  for (const d of o.defs || []) m.defines[d] = '';
  if (o.world) m.defines.WORLDNOISE = '';
  const C = (a) => new THREE.Color(a[0], a[1], a[2]);
  const U = {
    uColA: { value: C(o.a) },
    uColB: { value: C(o.b) },
    uColC: { value: C(o.c) },
    uDark: { value: C(o.d) },
    uVeinBase: { value: C(o.vein ?? [0.1, 0.15, 0.08]) },
    uGlow: { value: C(o.glow ?? [0, 0, 0]) },
    uCMix: { value: o.cmix ?? 0.6 },
    uDarkMix: { value: o.dmix ?? 0.7 },
    uNS: { value: o.ns ?? 2 },
    uBump: { value: o.bump ?? 0.01 },
    uGlowBase: { value: o.glowBase ?? 0 },
    uGlowGain: { value: o.glowGain ?? 0 },
  };
  m.userData.U = U;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, GU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
        #ifdef WORLDNOISE
          vec4 wpN = vec4(position, 1.0);
          #ifdef USE_INSTANCING
            wpN = instanceMatrix * wpN;
          #endif
          vObj = (modelMatrix * wpN).xyz;
        #else
          vObj = position;
        #endif`,
    );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + SURF_PARS)
      .replace('#include <color_fragment>', SURF_COLOR)
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + gCrev*0.15 - gVein*0.35, 0.04, 1.0);
        #ifdef METAL
          roughnessFactor = mix(roughnessFactor, 0.85, gRust);
        #endif
        #ifdef GROUND
          roughnessFactor = mix(roughnessFactor, 0.4, gPuddle);
        #endif`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        #ifdef METAL
          metalnessFactor = mix(metalnessFactor, 0.1, gRust);
        #endif`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        normal = perturbH(-vViewPosition, normal, gH * uBump);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          float pulse = 0.65 + 0.35*sin(uTime*2.6 + vObj.y*3.0);
          float gl = uGlowBase + uGlowGain * uRage;
          #ifdef VEINS
            totalEmissiveRadiance += uGlow * gVein * pulse * gl;
          #endif
          #ifdef GLOWALL
            totalEmissiveRadiance += uGlow * (0.4 + 0.6*gCrev) * gl;
          #endif
          #ifdef GROUND
            totalEmissiveRadiance += vec3(4.0, 1.3, 0.25) * gImpGlow + vec3(0.25, 0.6, 1.4) * gTerrLine;
          #endif
        }`,
      );
  };
  return m;
}

// ---------------------------------------------------------------- crowd (instanced, vertex-animated humanoids) and static instanced props
const CROWD_VERT = /* glsl */ `
attribute float aPart; attribute float aSkin;
#ifndef STATIC
attribute vec4 aAnim;
#endif
uniform vec3 uPiv[6]; uniform float uKind; uniform float uAtk; uniform float uTime;
varying vec3 vObj; varying float vSkin;
mat3 rotX(float a){ float c=cos(a), s=sin(a); return mat3(1.0,0.0,0.0, 0.0,c,s, 0.0,-s,c); }
mat3 rotZ(float a){ float c=cos(a), s=sin(a); return mat3(c,s,0.0, -s,c,0.0, 0.0,0.0,1.0); }
void crowdPose(inout vec3 p, inout vec3 n){
#ifdef STATIC
  #ifdef SWAY
    float hgt = max(p.y - 1.2, 0.0);
    p.x += sin(uTime*1.1 + instanceMatrix[3].x*0.21 + instanceMatrix[3].z*0.17) * 0.03 * hgt;
    p.z += cos(uTime*0.9 + instanceMatrix[3].x*0.13) * 0.022 * hgt;
  #endif
#else
  float part = aPart; float ph = aAnim.x, mode = aAnim.y, mt = aAnim.z, vr = aAnim.w;
  float s = sin(ph);
  float legL=0.0, legR=0.0, armL=0.0, armR=0.0, armLz=0.0, armRz=0.0, lean=0.0, roll=0.0, headX=0.0, fall=0.0, sink=0.0;
  bool soldier = uKind > 0.5 && uKind < 1.5;
  bool runner = uKind > 1.5 && uKind < 2.5;
  if (mode < 0.5) {
    legL = s*0.6; legR = -s*0.6;
    if (soldier) { armL = -0.95; armR = -0.85; lean = 0.08; roll = 0.04*s; }
    else if (runner) { legL = s*0.95; legR = -s*0.95; armL = -1.5 + 0.7*sin(ph+3.14159); armR = -1.5 + 0.7*s; lean = 0.55; roll = 0.06*s; headX = -0.35; }
    else { armL = -1.3 + 0.2*sin(ph*0.5 + vr*6.0); armR = -1.15 + 0.2*sin(ph*0.5 + 1.7 + vr*6.0); armLz = 0.12; armRz = -0.12;
      lean = 0.25 + 0.06*cos(2.0*ph); roll = 0.12*s; headX = 0.25 + 0.15*sin(ph*0.37 + vr*9.0); }
  } else if (mode < 1.5) {
    float u = fract(mt / uAtk + vr);
    if (soldier) { float r = exp(-u*10.0); armL = -1.5 + 0.18*r; armR = -1.45 + 0.18*r; lean = -0.06*r; }
    else { float up = smoothstep(0.0, 0.45, u), dn = smoothstep(0.45, 0.6, u);
      float a = mix(-1.2, -2.6, up); a = mix(a, -0.5, dn); armL = a; armR = a + 0.15;
      lean = 0.18 - 0.2*up + 0.6*dn - 0.4*smoothstep(0.7, 1.0, u); headX = 0.25*dn; }
    legL = 0.15; legR = -0.22;
  } else if (mode < 2.5) {
    float f = clamp(mt*2.2, 0.0, 1.0); fall = -f*f*1.5; armL = -2.3*f; armR = -2.0*f; legL = 0.25*f; headX = -0.4*f;
    sink = max(mt - 2.4, 0.0)*0.6;
  } else {
    float t2 = uTime + vr*20.0;
    if (soldier) { armL = -0.75; armR = -0.65; }
    else { lean = 0.42 + 0.05*sin(t2*1.1); headX = 0.6 + 0.12*sin(t2*0.7); armL = 0.1*sin(t2*0.9); armR = 0.1*sin(t2*0.8 + 1.0); roll = 0.07*sin(t2*0.5); }
  }
  mat3 R = mat3(1.0); vec3 pv = vec3(0.0);
  if (part > 1.5 && part < 2.5) { R = rotX(armL)*rotZ(armLz); pv = uPiv[2]; }
  else if ((part > 2.5 && part < 3.5) || part > 5.5) { R = rotX(armR)*rotZ(armRz); pv = uPiv[3]; }
  else if (part > 3.5 && part < 4.5) { R = rotX(legL); pv = uPiv[4]; }
  else if (part > 4.5 && part < 5.5) { R = rotX(legR); pv = uPiv[5]; }
  else if (part > 0.5 && part < 1.5) { R = rotX(headX); pv = uPiv[1]; }
  p = R*(p - pv) + pv; n = R*n;
  if (part < 3.5 || part > 5.5) { mat3 L = rotZ(roll)*rotX(lean); p = L*(p - uPiv[0]) + uPiv[0]; n = L*n; }
  if (fall < 0.0) { mat3 F = rotX(fall); p = F*p; n = F*n; }
  p.y -= sink;
#endif
}
`;
const CROWD_FRAG_PARS = /* glsl */ `
uniform float uTime; uniform float uNS; uniform float uBump; uniform float uVary; uniform vec3 uGlow; uniform vec3 uEye; uniform vec3 uRim;
varying vec3 vObj; varying float vSkin;
float gH=0.0; float gCrev=0.0; float gVein=0.0;
${NOISE}
`;
export function crowdMat(o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: o.rough ?? 0.75, metalness: 0 });
  m.defines = {};
  for (const d of o.defs || []) m.defines[d] = '';
  if (o.veins === false) m.defines.NOVEIN = '';
  const U = {
    uPiv: {
      value: (
        o.piv || [
          [0, 1, 0],
          [0, 1.5, 0],
          [0.2, 1.4, 0],
          [-0.2, 1.4, 0],
          [0.1, 0.95, 0],
          [-0.1, 0.95, 0],
        ]
      ).map((a) => new V3(...a)),
    },
    uKind: { value: o.kind ?? 0 },
    uAtk: { value: o.atk ?? 1.3 },
    uNS: { value: o.ns ?? 6 },
    uBump: { value: o.bump ?? 0.006 },
    uVary: { value: o.vary ?? 1 },
    uGlow: { value: new THREE.Color(...(o.glow ?? [0.3, 0.9, 0.2])) },
    uRim: { value: new THREE.Color(...(o.rim ?? [0, 0, 0])) },
    uEye: { value: new THREE.Color(...(o.eye ?? [4, 1.2, 0.2])) },
  };
  m.userData.U = U;
  const vertHook = (sh) => {
    Object.assign(sh.uniforms, U, { uTime: GU.uTime });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + CROWD_VERT);
  };
  m.onBeforeCompile = (sh) => {
    vertHook(sh);
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <beginnormal_vertex>',
        '#include <beginnormal_vertex>\nvec3 cpP = position; crowdPose(cpP, objectNormal);',
      )
      .replace('#include <begin_vertex>', 'vec3 transformed = cpP; vObj = position; vSkin = aSkin;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + CROWD_FRAG_PARS)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          vec3 P = vObj * uNS;
          float n1 = fbm(P); float n3 = snoise(P*6.0 + 2.0);
          gCrev = smoothstep(0.05, -0.5, n1);
          vec3 col = diffuseColor.rgb * (1.0 + uVary*(-0.18 + 0.3*n1 + 0.1*n3));
          col = mix(col, col*0.3, gCrev*0.55*uVary);
          #if !defined(STATIC) && !defined(NOVEIN)
            float vn = abs(snoise(P*1.7 + 3.0));
            gVein = (1.0 - smoothstep(0.0, 0.07, vn)) * clamp(vSkin, 0.0, 1.0) * smoothstep(0.0, 0.5, snoise(P*0.6 + 2.0));
            col = mix(col, col*vec3(0.45,0.75,0.4), gVein);
          #endif
          diffuseColor.rgb = col; gH = n1*0.6 + n3*0.25;
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + gCrev*0.2 - gVein*0.3, 0.05, 1.0);',
      )
      .replace(
        '#include <normal_fragment_maps>',
        '#include <normal_fragment_maps>\nnormal = perturbH(-vViewPosition, normal, gH * uBump);',
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += uGlow * gVein * (0.5 + 0.5*sin(uTime*2.0 + vObj.y*5.0));
        if (vSkin > 1.5) totalEmissiveRadiance += uEye;
        totalEmissiveRadiance += uRim * pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0);`,
      );
  };
  m.customProgramCacheKey = () => 'crowd' + Object.keys(m.defines).join();
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  d.defines = { ...m.defines };
  d.onBeforeCompile = (sh) => {
    vertHook(sh);
    sh.vertexShader = sh.vertexShader.replace(
      '#include <begin_vertex>',
      'vec3 transformed = position; vec3 cpN = vec3(0.0, 1.0, 0.0); crowdPose(transformed, cpN);',
    );
  };
  d.customProgramCacheKey = () => 'crowdDepth' + Object.keys(d.defines).join();
  m.userData.depth = d;
  return m;
}
