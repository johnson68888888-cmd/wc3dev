// WebGPU renderer, scene, fog, lights, post-processing (bloom + colour grade, vignette, grain) and resize.
import { autoPixelRatio, createRenderer, gradedPipeline, nightSky, SHADOW_LAYER } from '@wc3dev/render';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as THREE from 'three/webgpu';
import { ALLOW_WEBGL } from './env.ts';
import { GU } from './uniforms.ts';

declare global {
  interface Window {
    /** Set when the browser has no WebGPU: the page shows the message instead of the load timeout. */
    __noWebGPU?: boolean;
  }
}

export const canvas = document.getElementById('c') as HTMLCanvasElement;
const created = await createRenderer(canvas, { allowWebGL: ALLOW_WEBGL });
if (!created) {
  window.__noWebGPU = true;
  const el = document.getElementById('loading') as HTMLElement;
  el.textContent = '需要最新版浏览器（支持 WebGPU 的 Chrome / Edge / Safari / Firefox）';
  await new Promise<never>(() => {}); // stop here: nothing else can run without a renderer
}
export const renderer = created as THREE.WebGPURenderer;
/** Render scale follows measured frame time (see packages/render quality.ts). */
export const scale = autoPixelRatio(renderer);
renderer.setSize(innerWidth, innerHeight, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

export const scene = new THREE.Scene();
export const FOG = new THREE.Color(0.03, 0.04, 0.055);
scene.fog = new THREE.FogExp2(FOG, 0.0068);
scene.background = FOG.clone();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.14;
export const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.5, 900);

scene.add(new THREE.HemisphereLight(new THREE.Color(0.34, 0.42, 0.6), new THREE.Color(0.08, 0.06, 0.04), 1.45));
export const MOON_DIR = new THREE.Vector3(-0.45, 0.62, -0.62).normalize();
/** Shadow-casting moonlight; camera.ts keeps its shadow box on the view. */
export const moon = new THREE.DirectionalLight(new THREE.Color(0.66, 0.76, 1.0), 3.0);
moon.castShadow = true;
moon.shadow.mapSize.set(4096, 4096);
Object.assign(moon.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 220 });
moon.shadow.bias = -0.0004;
moon.shadow.normalBias = 0.04;
/** Coarse shadow-only casters (forest) live on SHADOW_LAYER. */
moon.shadow.camera.layers.enable(SHADOW_LAYER);
scene.add(moon, moon.target);
/** Warm fill light from the camp side. */
export const keyL = new THREE.DirectionalLight(new THREE.Color(1.0, 0.62, 0.38), 0.45);
keyL.position.set(30, 25, 40);
scene.add(keyL, keyL.target);
scene.add(nightSky({ fog: FOG, moonDir: MOON_DIR, time: GU.uTime }));

/** Scene -> bloom -> grade -> tone mapping / sRGB. */
export const post = gradedPipeline(renderer, scene, camera, { time: GU.uTime });

export function onResize(): void {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight, false);
}
addEventListener('resize', onResize);
