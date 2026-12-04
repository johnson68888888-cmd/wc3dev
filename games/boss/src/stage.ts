// Renderer, night stage (scene, camera, lights, sky), adaptive quality, lights on the boss, graded post.
import { autoQuality, fitWindow, gradedPipeline, nightStage, rendererOrStop } from '@wc3dev/render';
import type * as THREE from 'three/webgpu';
import { DETAIL, STAGE } from './data/demo.ts';
import { ALLOW_WEBGL } from './env.ts';
import { GU } from './uniforms.ts';

declare global {
  interface Window {
    __bossReady?: boolean;
  }
}

export const canvas = document.getElementById('c') as HTMLCanvasElement;
const loading = document.getElementById('loading') as HTMLElement;
export const renderer = await rendererOrStop(canvas, loading, { allowWebGL: ALLOW_WEBGL });
const stage = nightStage(renderer, GU.uTime, STAGE);
export const { scene, camera } = stage;
fitWindow(renderer, camera);
/** Render scale and shadow-map detail follow measured frame time. */
export const scale = autoQuality(renderer, {
  details: DETAIL.length - 1,
  detail: (level) => stage.moon.shadow.mapSize.setScalar((DETAIL[level] ?? DETAIL[0]).shadowMap),
});

/** Keeps the moon's tight shadow box and the warm key light on the boss. */
export function lightsFollow(p: THREE.Vector3): void {
  stage.follow(p.x, p.y, p.z);
}

export const post = gradedPipeline(renderer, scene, camera, {
  time: GU.uTime,
  bloom: [0.6, 0.55, 0.9],
  saturation: 1,
  splitTint: false,
  vignette: 0.3,
  grain: 0.01,
});
