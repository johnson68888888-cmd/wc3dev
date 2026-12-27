// Renderer, night stage (scene, camera, lights, sky), adaptive detail levels and post (GTAO, bloom, grade, grain).
import { autoQuality, fitWindow, gradedPipeline, nightStage, rendererOrStop, SHADOW_LAYER } from '@wc3dev/render';
import { deviceReady } from '../app/adapter.ts';
import { menuTurn } from '../app/engine-bridge.ts';
import { ALLOW_WEBGL } from '../app/env.ts';
import { PREFS } from '../app/prefs.ts';
import { GFX, type GfxKey } from '../data/settings.ts';
import { BLOOM, DETAIL, STAGE } from '../data/view.ts';
import { timeGrade } from './time-grade.ts';
import { GU } from './uniforms.ts';

export const canvas = document.getElementById('c') as HTMLCanvasElement;
const loading = document.getElementById('loading') as HTMLElement;
export const renderer = await rendererOrStop(canvas, loading, { allowWebGL: ALLOW_WEBGL, deviceReady });
await menuTurn();
/** Scene, camera, shadow-casting moon and warm key light; camera.ts keeps the lights on the view. */
export const stage = nightStage(renderer, GU.uTime, STAGE);
export const { scene, camera, moon } = stage;
fitWindow(renderer, camera);
/** Coarse shadow-only casters (forest) live on SHADOW_LAYER. */
moon.shadow.camera.layers.enable(SHADOW_LAYER);

/** Scene -> [GTAO] -> [bloom] -> grade -> tone mapping / sRGB; one prebuilt pipeline per DETAIL post combination. */
export const post = gradedPipeline(renderer, scene, camera, {
  time: GU.uTime,
  bloom: BLOOM,
  variants: DETAIL,
  finish: timeGrade,
});

/** View settings of the current detail level; the forest and crowds read `lod` per frame. */
export const detail = { level: 0, lod: 1, ultra: false };
const detailHooks: ((d: (typeof DETAIL)[number]) => void)[] = [];
/** Calls `fn` with the detail level's numbers now and on every change. */
export function onDetail(fn: (d: (typeof DETAIL)[number]) => void): void {
  detailHooks.push(fn);
  fn(DETAIL[detail.level] ?? DETAIL[0]);
}
let lastShadowMap = STAGE.shadow.map as number;
let lastRatio = -1;
const ratioTarget = {
  setPixelRatio(r: number): void {
    if (r === lastRatio) return;
    lastRatio = r;
    renderer.setPixelRatio(r);
  },
};
export function applyDetail(level: number): void {
  const d = DETAIL[level] ?? DETAIL[0];
  detail.level = level;
  detail.lod = d.lod;
  if (d.shadowMap !== lastShadowMap) {
    lastShadowMap = d.shadowMap;
    moon.shadow.mapSize.setScalar(d.shadowMap);
  }
  post.set(d);
  for (const fn of detailHooks) fn(d);
}
/** Render scale and detail follow measured frame time (longer window & upAfter avoid mid-wave swapchain thrashing). */
export const scale = autoQuality(ratioTarget, {
  details: DETAIL.length - 1,
  detail: applyDetail,
  window: 60,
  upAfter: 20,
  remember: 'bastion3d.quality',
});

/** Graphics preset (settings): `auto` adapts, the others hold their ladder step. */
export function setGfx(key: GfxKey): void {
  const p = GFX.find((g) => g.key === key) ?? GFX[0];
  // The same ladder step can also be reached by auto. The model policy follows the preset itself.
  detail.ultra = p.key === 'ultra';
  if ('step' in p) scale.pinStep(p.step);
  else scale.pin(null);
}
setGfx(PREFS.gfx);
