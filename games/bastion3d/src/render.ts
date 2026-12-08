// Renderer, night stage (scene, camera, lights, sky), adaptive detail levels and post (GTAO, bloom, grade, grain).
import { autoQuality, fitWindow, gradedPipeline, nightStage, rendererOrStop, SHADOW_LAYER } from '@wc3dev/render';
import { GFX, type GfxKey } from './data/settings.ts';
import { DETAIL, STAGE } from './data/view.ts';
import { ALLOW_WEBGL } from './env.ts';
import { PREFS } from './prefs.ts';
import { GU } from './uniforms.ts';

export const canvas = document.getElementById('c') as HTMLCanvasElement;
const loading = document.getElementById('loading') as HTMLElement;
export const renderer = await rendererOrStop(canvas, loading, { allowWebGL: ALLOW_WEBGL });
/** Scene, camera, shadow-casting moon and warm key light; camera.ts keeps the lights on the view. */
export const stage = nightStage(renderer, GU.uTime, STAGE);
export const { scene, camera, moon } = stage;
fitWindow(renderer, camera);
/** Coarse shadow-only casters (forest) live on SHADOW_LAYER. */
moon.shadow.camera.layers.enable(SHADOW_LAYER);

/** Scene -> [GTAO] -> [bloom] -> grade -> tone mapping / sRGB; one prebuilt pipeline per DETAIL post combination. */
export const post = gradedPipeline(renderer, scene, camera, { time: GU.uTime, variants: DETAIL });

/** View settings of the current detail level; the forest and crowds read `lod` per frame. */
export const detail = { level: 0, lod: 1 };
const detailHooks: ((d: (typeof DETAIL)[number]) => void)[] = [];
/** Calls `fn` with the detail level's numbers now and on every change. */
export function onDetail(fn: (d: (typeof DETAIL)[number]) => void): void {
  detailHooks.push(fn);
  fn(DETAIL[detail.level] ?? DETAIL[0]);
}
export function applyDetail(level: number): void {
  const d = DETAIL[level] ?? DETAIL[0];
  detail.level = level;
  detail.lod = d.lod;
  moon.shadow.mapSize.setScalar(d.shadowMap);
  post.set(d);
  for (const fn of detailHooks) fn(d);
}
/** Render scale and detail follow measured frame time (see packages/render quality.ts). */
export const scale = autoQuality(renderer, {
  details: DETAIL.length - 1,
  detail: applyDetail,
  remember: 'bastion3d.quality',
});

/** Graphics preset (settings): `auto` adapts, the others hold their ladder step. */
export function setGfx(key: GfxKey): void {
  const p = GFX.find((g) => g.key === key) ?? GFX[0];
  if ('step' in p) scale.pinStep(p.step);
  else scale.pin(null);
}
setGfx(PREFS.gfx);
