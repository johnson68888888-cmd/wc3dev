// renderer, lights, sky, post-processing, RTS camera.
import './util.js'; // legacy: keeps the old file evaluation order until sim / render are split (migration step 3)
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { clamp, lerp, noise3, smooth } from '@wc3dev/core';
import { V3 } from '@wc3dev/procgeo';
import { GU, NOISE, REDUCED } from './util.js';
export const canvas = document.getElementById('c');
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
const PR = Math.min(devicePixelRatio || 1, 2);
renderer.setPixelRatio(PR);
renderer.setSize(innerWidth, innerHeight, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
export const scene = new THREE.Scene();
const FOG = new THREE.Color(0.03, 0.04, 0.055);
scene.fog = new THREE.FogExp2(FOG, 0.0068);
scene.background = FOG.clone();
{
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.14;
}
export const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.5, 900);

const hemi = new THREE.HemisphereLight(new THREE.Color(0.34, 0.42, 0.6), new THREE.Color(0.08, 0.06, 0.04), 1.45);
scene.add(hemi);
const MOON_DIR = new V3(-0.45, 0.62, -0.62).normalize();
const moon = new THREE.DirectionalLight(new THREE.Color(0.66, 0.76, 1.0), 3.0);
moon.castShadow = true;
moon.shadow.mapSize.set(4096, 4096);
Object.assign(moon.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 220 });
moon.shadow.bias = -0.0004;
moon.shadow.normalBias = 0.04;
scene.add(moon, moon.target);
const keyL = new THREE.DirectionalLight(new THREE.Color(1.0, 0.62, 0.38), 0.45);
keyL.position.set(30, 25, 40);
scene.add(keyL);

const sky = new THREE.Mesh(
  new THREE.SphereGeometry(600, 64, 32),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { uMoon: { value: MOON_DIR }, uTime: GU.uTime, uFog: { value: FOG } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader:
      NOISE +
      `
    uniform vec3 uMoon; uniform float uTime; uniform vec3 uFog; varying vec3 vDir;
    void main(){
      vec3 d = normalize(vDir); float h = clamp(d.y, 0.0, 1.0);
      vec3 col = mix(uFog*1.25, vec3(0.004,0.006,0.012), pow(h, 0.45));
      float md = max(dot(d, uMoon), 0.0);
      col += vec3(0.5,0.6,0.8)*pow(md, 40.0)*0.25 + vec3(0.35,0.45,0.6)*pow(md, 6.0)*0.05;
      float disc = smoothstep(0.99935, 0.9996, md);
      col += disc * vec3(2.6,2.7,2.9) * (0.72 + 0.28*(snoise(d*70.0)*0.5+0.5));
      vec3 g = floor(d*220.0); float hs = fract(sin(dot(g, vec3(12.9898,78.233,37.719)))*43758.5453);
      col += step(0.9975, hs) * smoothstep(0.05,0.35,d.y) * (0.6+0.4*sin(uTime*2.0+hs*50.0)) * vec3(0.9,0.95,1.2) * (1.0-disc);
      vec2 cp = d.xz/(d.y+0.12);
      float cl = smoothstep(0.0, 0.55, fbm(vec3(cp*0.9 + vec2(uTime*0.004, 0.0), 1.3))) * smoothstep(0.0, 0.25, d.y);
      col = mix(col, vec3(0.03,0.035,0.045) + vec3(0.25,0.3,0.4)*pow(md,10.0)*0.6, cl*0.85);
      col = mix(uFog, col, smoothstep(-0.02, 0.2, d.y));
      gl_FragColor = vec4(col, 1.0);
    }`,
  }),
);
sky.renderOrder = -1;
sky.frustumCulled = false;
scene.add(sky);

export const composer = new EffectComposer(
  renderer,
  new THREE.WebGLRenderTarget(innerWidth * PR, innerHeight * PR, { type: THREE.HalfFloatType, samples: 4 }),
);
composer.setPixelRatio(PR);
composer.setSize(innerWidth, innerHeight);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.5, 0.5, 0.92);
composer.addPass(bloom);
composer.addPass(
  new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uTime: GU.uTime, uHurt: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime; uniform float uHurt; varying vec2 vUv;
    void main(){ vec4 c = texture2D(tDiffuse, vUv); vec2 q = vUv - 0.5;
      float lum = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
      c.rgb = max(mix(vec3(lum), c.rgb, 1.12), 0.0);
      c.rgb *= mix(vec3(0.9, 1.0, 1.14), vec3(1.1, 1.0, 0.88), smoothstep(0.02, 0.7, lum)); float r = length(q*vec2(1.15,1.0)); float v = smoothstep(0.9, 0.25, r);
      c.rgb *= mix(0.4, 1.0, v); c.rgb += vec3(0.5,0.02,0.0) * uHurt * smoothstep(0.35, 0.8, r);
      float g = fract(sin(dot(vUv*vec2(1913.0,1087.0) + fract(uTime)*61.0, vec2(12.9898,78.233)))*43758.5453);
      c.rgb = max(c.rgb + (g-0.5)*0.008, 0.0); gl_FragColor = c; }`,
  }),
);
export const vignettePass = composer.passes[composer.passes.length - 1];
composer.addPass(new OutputPass());
export const PU = { uScale: { value: 1 } };
export function onResize() {
  const w = innerWidth,
    h = innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  bloom.resolution.set(w, h);
  PU.uScale.value = (h * PR) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
}
addEventListener('resize', onResize);

// ---------------------------------------------------------------- RTS camera
export const CAM = {
  tx: 0,
  tz: 6,
  dist: 46,
  tdist: 46,
  yaw: 0.55,
  tyaw: 0.55,
  shake: 0,
  shakeOff: new V3(),
  orbit: true,
};
export const KEYS = new Set();
export const MOUSE = { x: innerWidth / 2, y: innerHeight / 2, inside: false, mid: false, lx: 0, ly: 0 };
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  KEYS.add(e.code);
});
addEventListener('keyup', (e) => KEYS.delete(e.code));
addEventListener('blur', () => KEYS.clear());
document.addEventListener('mouseleave', () => {
  MOUSE.inside = false;
});
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    CAM.tdist = clamp(CAM.tdist * 1.12 ** (e.deltaY / 100), 14, 110);
  },
  { passive: false },
);
export function camShake(a) {
  if (!REDUCED) CAM.shake = Math.max(CAM.shake, a);
}
export function camUpdate(dt) {
  if (CAM.orbit) {
    CAM.tyaw += dt * 0.05;
  }
  let fx = 0,
    fz = 0;
  if (KEYS.has('KeyW') || KEYS.has('ArrowUp')) fz -= 1;
  if (KEYS.has('KeyS') || KEYS.has('ArrowDown')) fz += 1;
  if (KEYS.has('KeyA') || KEYS.has('ArrowLeft')) fx -= 1;
  if (KEYS.has('KeyD') || KEYS.has('ArrowRight')) fx += 1;
  if (MOUSE.inside && !MOUSE.mid && !CAM.orbit) {
    const m = 6;
    if (MOUSE.x <= m) fx -= 1;
    if (MOUSE.x >= innerWidth - m) fx += 1;
    if (MOUSE.y <= m) fz -= 1;
    if (MOUSE.y >= innerHeight - m) fz += 1;
  }
  if (KEYS.has('KeyQ')) CAM.tyaw += dt * 1.6;
  if (KEYS.has('KeyE')) CAM.tyaw -= dt * 1.6;
  const sp = CAM.dist * 1.1 * dt,
    sy = Math.sin(CAM.yaw),
    cy = Math.cos(CAM.yaw);
  // screen-up on the ground is -(sin yaw, cos yaw); screen-right is (cos yaw, -sin yaw)
  CAM.tx += (fx * cy + fz * sy) * sp;
  CAM.tz += (-fx * sy + fz * cy) * sp;
  CAM.tx = clamp(CAM.tx, -96, 96);
  CAM.tz = clamp(CAM.tz, -96, 96);
  CAM.dist += (CAM.tdist - CAM.dist) * (1 - Math.exp(-dt * 10));
  CAM.yaw += (CAM.tyaw - CAM.yaw) * (1 - Math.exp(-dt * 10));
  const pitch = lerp(0.72, 1.08, smooth(14, 100, CAM.dist));
  camera.position.set(
    CAM.tx + Math.sin(CAM.yaw) * Math.cos(pitch) * CAM.dist,
    Math.sin(pitch) * CAM.dist,
    CAM.tz + Math.cos(CAM.yaw) * Math.cos(pitch) * CAM.dist,
  );
  camera.lookAt(CAM.tx, 0.5, CAM.tz);
  if (CAM.fix) {
    camera.position.set(...CAM.fix.pos);
    camera.lookAt(...CAM.fix.at);
  } // debug close-ups: __dbg.CAM.fix = { pos, at }
  CAM.shake *= Math.exp(-dt * 5);
  if (CAM.shake > 0.002) {
    const t = performance.now() * 0.02;
    CAM.shakeOff.set(noise3(t, 0, 0), noise3(0, t, 5), noise3(9, 0, t)).multiplyScalar(CAM.shake * 0.6);
    camera.position.add(CAM.shakeOff);
  }
  // shadow camera follows the view; its size follows zoom
  const half = clamp(CAM.dist * 0.95, 22, 80),
    sc = moon.shadow.camera;
  if (Math.abs(sc.right - half) > 2) {
    sc.left = -half;
    sc.right = half;
    sc.top = half;
    sc.bottom = -half;
    sc.updateProjectionMatrix();
  }
  moon.target.position.set(CAM.tx, 0, CAM.tz);
  moon.position.set(CAM.tx, 0, CAM.tz).addScaledVector(MOON_DIR, 110);
  keyL.target.position.set(CAM.tx, 0, CAM.tz);
  keyL.position.set(CAM.tx + 30, 25, CAM.tz + 40);
  keyL.target.updateMatrixWorld();
  sky.position.copy(camera.position);
}
export function camFocus(x, z) {
  CAM.tx = x;
  CAM.tz = z;
}
export const _ray = new THREE.Raycaster(),
  _ndc = new THREE.Vector2(),
  _plane = new THREE.Plane(new V3(0, 1, 0), 0),
  _hit = new V3();
export function groundAt(sx, sy, out = new V3()) {
  _ndc.set((sx / innerWidth) * 2 - 1, -(sy / innerHeight) * 2 + 1);
  _ray.setFromCamera(_ndc, camera);
  return _ray.ray.intersectPlane(_plane, out) ? out : null;
}
const _proj = new V3();
export function toScreen(x, y, z) {
  _proj.set(x, y, z).project(camera);
  return [((_proj.x + 1) / 2) * innerWidth, ((1 - _proj.y) / 2) * innerHeight, _proj.z];
}
