// WebGPU renderer, scene, fog, lights, night sky, post (bloom + grade) and resize.
import { autoPixelRatio, createRenderer, gradedPipeline, nightSky } from '@wc3dev/render';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as THREE from 'three/webgpu';
import { CAM } from './data/demo.ts';
import { ALLOW_WEBGL } from './env.ts';
import { GU } from './uniforms.ts';

declare global {
  interface Window {
    /** Set when the browser has no WebGPU: the page shows the message instead of the load timeout. */
    __noWebGPU?: boolean;
    __bossReady?: boolean;
  }
}

export const canvas = document.getElementById('c') as HTMLCanvasElement;
const created = await createRenderer(canvas, { allowWebGL: ALLOW_WEBGL });
if (!created) {
  window.__noWebGPU = true;
  const el = document.getElementById('loading') as HTMLElement;
  el.textContent = '需要最新版浏览器（支持 WebGPU 的 Chrome / Edge / Safari / Firefox）';
  await new Promise<never>(() => {}); // nothing else can run without a renderer
}
export const renderer = created as THREE.WebGPURenderer;
/** Render scale follows measured frame time. */
export const scale = autoPixelRatio(renderer);
renderer.setSize(innerWidth, innerHeight, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

export const scene = new THREE.Scene();
const FOG = new THREE.Color(0.016, 0.022, 0.03);
scene.fog = new THREE.FogExp2(FOG, 0.019);
scene.background = FOG.clone();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.12;
export const camera = new THREE.PerspectiveCamera(CAM.fov, innerWidth / innerHeight, 0.1, 700);

scene.add(new THREE.HemisphereLight(new THREE.Color(0.26, 0.33, 0.45), new THREE.Color(0.05, 0.035, 0.025), 0.9));
const MOON_DIR = new THREE.Vector3(-0.45, 0.55, -0.7).normalize();
const moon = new THREE.DirectionalLight(new THREE.Color(0.62, 0.72, 0.95), 2.4);
moon.castShadow = true;
moon.shadow.mapSize.set(4096, 4096);
Object.assign(moon.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 90 });
moon.shadow.bias = -0.0003;
moon.shadow.normalBias = 0.035;
const key = new THREE.DirectionalLight(new THREE.Color(1.0, 0.6, 0.36), 0.6);
scene.add(moon, moon.target, key, key.target);
scene.add(nightSky({ fog: FOG, moonDir: MOON_DIR, time: GU.uTime, radius: 400 }));

/** Keeps the moon's tight shadow box and the warm key light on the boss. */
export function lightsFollow(p: THREE.Vector3): void {
  moon.target.position.copy(p);
  moon.position.copy(p).addScaledVector(MOON_DIR, 40);
  key.target.position.copy(p);
  key.position.set(p.x + 8, p.y + 6, p.z + 10);
}

export const post = gradedPipeline(renderer, scene, camera, {
  time: GU.uTime,
  bloom: [0.6, 0.55, 0.9],
  saturation: 1,
  splitTint: false,
  vignette: 0.3,
  grain: 0.01,
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight, false);
});
