// Entry: mounts the instant-boot launcher shell (~150 ms), then evaluates the 3D WebGPU engine module while idle in
// the launcher and boots it on match start (eagerly in #test, #units, and #webgl smoke-test modes).
// Text tables first: every module after it builds its text in the chosen language.
import '../i18n/t.ts';
import './errors.ts';
import { adapterReady } from './adapter.ts';
import '../style/fonts.css';
import '../style/base.css';
import '../style/chooser.css';
import '../style/reach.css';
import '../style/top-bar.css';
import '../style/deputy.css';
import '../style/calamity.css';
import '../style/bottom.css';
import '../style/technology.css';
import '../style/study-grid.css';
import '../style/tooltip.css';
import '../style/go.css';
import '../style/sel-panel.css';
import '../style/portrait.css';
import '../style/attrs.css';
import '../style/sel-group.css';
import '../style/control.css';
import '../style/inventory.css';
import '../style/material-shelf.css';
import '../style/anvil.css';
import '../style/dawn.css';
import '../style/garrison.css';
import '../style/status.css';
import '../style/idle-dock.css';
import '../style/subgroup.css';
import '../style/card.css';
import '../style/hero-slots.css';
import '../style/cooldown.css';
import '../style/overlays.css';
import '../style/legacy.css';
import '../style/vault.css';
import '../style/launcher-nav.css';
import '../style/lobby.css';
import '../style/launcher-play.css';
import '../style/battle.css';
import '../style/launcher-rules.css';
import '../style/save-slots.css';
import '../style/follow.css';
import '../style/reclaim.css';
import '../style/replay.css';
import '../style/float-text.css';
import '../style/loot-names.css';
import '../style/alert-edge.css';
import '../style/settings.css';
import '../style/settings-info.css';
import '../style/banner.css';
import '../style/hint.css';
import '../style/map-loading.css';
import '../style/map-loading-brief.css';
import '../style/en-layout.css';
import { LOAD } from '../data/load.ts';
import { debugViewOn } from '../dev/debug-path-logic.ts';
import { initFullscreen } from '../hud/fullscreen.ts';
import { warmIcons } from '../hud/icons/warm.ts';
import { mountLauncherHud } from '../hud/launcher-shell.tsx';
import { menuOpen } from '../hud/state.ts';
import { currentLang, t } from '../i18n/t.ts';
import { loadLegacy } from '../meta/legacy.ts';
import { pendingModels, startModels } from '../render/common-models.ts';
import { offerContinue } from '../save/save-store.ts';
import { type LoadScreenState, loadScreen, setEngineLoader } from './engine-bridge.ts';
import { ALLOW_WEBGL, NO_DRAW, SHOWCASE, TEST } from './env.ts';

declare global {
  interface Window {
    __showLoad?: (s: LoadScreenState | null) => void;
  }
}

const NO_WEBGPU_TEXT = t`需要最新版浏览器（支持 WebGPU 的 Chrome / Edge / Safari / Firefox）`;

function hideLoading(el: HTMLElement | null): void {
  if (!el) return;
  el.style.opacity = '0';
  el.style.pointerEvents = 'none';
  setTimeout(() => el.remove(), 260);
}

function startTests(): void {
  menuOpen.value = false;
  setTimeout(() => void import('../dev/selftest.ts').then((m) => m.runTests()), 50);
}

const loadPathDebug = async () =>
  debugViewOn(location.hash, 'path') ? new (await import('../dev/debug-path-view.ts')).PathDebug() : null;
const loadGallery = () => import('../dev/gallery.ts');

let engineModule: Promise<typeof import('./engine.ts')> | null = null;
/** engine.ts evaluated once: its module graph creates the WebGPU device and the render pipelines. */
const importEngine = (): Promise<typeof import('./engine.ts')> => {
  engineModule ??= import('./engine.ts');
  return engineModule;
};
setEngineLoader(() =>
  importEngine().then((m) => m.bootEngine({ eager: false, loadPathDebug, loadGallery, onTestStart: startTests })),
);

const loading = document.getElementById('loading') as HTMLElement;
// index.html is written in Chinese; the chosen language replaces its few words before anything is shown
if (currentLang() !== 'zh') {
  document.documentElement.lang = currentLang();
  document.title = t`尸潮孤城 3D`;
  loading.textContent = t`正在启动登录器…`;
  document.getElementById('c')?.setAttribute('aria-label', t`战场。左键选择，右键下令，方向键平移`);
}
const hud = document.getElementById('hud') as HTMLElement;
initFullscreen();
// ui-shots.spec: shows the loading screen without a GPU (#nodraw skips it on real loads)
if (NO_DRAW)
  window.__showLoad = (s) => {
    loadScreen.value = s;
  };

const eager =
  TEST || SHOWCASE || ALLOW_WEBGL || import.meta.env.MODE === 'buildings' || import.meta.env.MODE === 'model-lab';
if (!ALLOW_WEBGL && navigator.gpu && import.meta.env.MODE === 'production') startModels();
// Read local progress during driver startup. Keep the icon atlases out of the critical path.
if (!eager && navigator.gpu) {
  void offerContinue();
  void loadLegacy();
}
if (!ALLOW_WEBGL && !(await adapterReady)) {
  pendingModels?.stop();
  hud.hidden = true;
  window.__noWebGPU = true;
  loading.textContent = NO_WEBGPU_TEXT;
} else if (eager) {
  if (import.meta.env.MODE === 'model-lab') await import('../dev/lab-early.ts');
  await import('./engine.ts').then((m) =>
    m.bootEngine({ eager: true, loadPathDebug, loadGallery, onTestStart: startTests }),
  );
} else {
  // On a warm page the adapter may be available before the single-file script has finished.
  // Finish the document first so the launcher's image requests cannot hold up its first paint.
  if (document.readyState !== 'complete')
    await new Promise<void>((resolve) => window.addEventListener('load', () => resolve(), { once: true }));
  mountLauncherHud(hud);
  window.__ready = true;
  hideLoading(loading);
  requestAnimationFrame(() => void warmIcons());
  // while the player reads the launcher: map, models and shaders ready before 开始. A failure here shows at 开始,
  // which tries again.
  const ready = (): void => void importEngine().then((m) => m.prepare().catch(() => {}));
  requestAnimationFrame(() =>
    setTimeout(() => requestIdleCallback(ready, { timeout: LOAD.prepareIdleMs }), LOAD.prepareMs),
  );
}
