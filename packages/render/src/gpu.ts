// WebGPU renderer start-up: adapter check, WebGL 2 backend only when a test asks for it, window fitting.
import { t } from '@wc3dev/core';
import { type PerspectiveCamera, WebGPURenderer } from 'three/webgpu';
import { sharePrograms } from './plain-names.ts';
import { LoopedLighting } from './point-lights.ts';

type GpuNavigator = Navigator & { gpu?: { requestAdapter(): Promise<unknown> } };

/** True when the browser hands out a WebGPU adapter (headless cloud Chromium has `navigator.gpu` but no adapter). */
async function hasWebGPU(): Promise<boolean> {
  const gpu = (navigator as GpuNavigator).gpu;
  return !!gpu && !!(await gpu.requestAdapter());
}

export type RendererOpts = {
  antialias?: boolean;
  /**
   * Use the WebGL 2 backend when there is no adapter (tests on software GL); otherwise return null.
   * Default: the page hash contains `webgl` (the e2e tests open games with `#webgl`).
   */
  allowWebGL?: boolean;
};

/** Initialised WebGPURenderer, or null when WebGPU is missing and WebGL was not allowed. */
async function createRenderer(
  canvas: HTMLCanvasElement,
  { antialias = false, allowWebGL = location.hash.includes('webgl') }: RendererOpts = {},
): Promise<WebGPURenderer | null> {
  const gpu = await hasWebGPU();
  if (!gpu && !allowWebGL) return null;
  const renderer = new WebGPURenderer({ canvas, antialias, forceWebGL: !gpu, powerPreference: 'high-performance' });
  renderer.lighting = new LoopedLighting();
  await renderer.init();
  if (gpu) sharePrograms(renderer);
  return renderer;
}

declare global {
  interface Window {
    /** Set when the browser has no WebGPU: pages show the message instead of their load timeout. */
    __noWebGPU?: boolean;
  }
}

const NO_WEBGPU_TEXT = t`需要最新版浏览器（支持 WebGPU 的 Chrome / Edge / Safari / Firefox）`;

/** createRenderer, or: show NO_WEBGPU_TEXT in `el`, set window.__noWebGPU and never resolve (nothing can run). */
export async function rendererOrStop(
  canvas: HTMLCanvasElement,
  el: HTMLElement,
  o?: RendererOpts,
): Promise<WebGPURenderer> {
  const r = await createRenderer(canvas, o);
  if (r) return r;
  window.__noWebGPU = true;
  el.textContent = NO_WEBGPU_TEXT;
  return new Promise<never>(() => {});
}

/** Keeps the canvas at window size and the camera aspect in step: sizes now and on every resize. */
export function fitWindow(renderer: WebGPURenderer, camera: PerspectiveCamera): void {
  const fit = (): void => {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', fit);
  fit();
}
