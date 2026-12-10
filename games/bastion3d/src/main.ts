// Entry: mounts the instant-boot launcher shell (~150 ms) and loads the 3D WebGPU engine lazily on match start
// (or eagerly in #test, #units, and #webgl smoke-test modes).
import './errors.ts';
import './style/base.css';
import './style/top-bar.css';
import './style/bottom.css';
import './style/sel-panel.css';
import './style/frost-theme.css';
import './style/stat-chips.css';
import './style/inventory.css';
import './style/garrison.css';
import './style/idle-dock.css';
import './style/subgroup.css';
import './style/card.css';
import './style/cooldown.css';
import './style/overlays.css';
import './style/legacy.css';
import './style/lobby.css';
import './style/launcher-phone.css';
import './style/launcher-play.css';
import './style/launcher-rules.css';
import './style/save-slots.css';
import './style/follow.css';
import './style/replay.css';
import './style/float-text.css';
import './style/loot-names.css';
import './style/alert-edge.css';
import './style/settings.css';
import './style/settings-info.css';
import './style/banner.css';
import './style/boon.css';
import './style/hint.css';
import './style/map-loading.css';
import './style/map-loading-brief.css';
import { debugViewOn } from './debug-path-logic.ts';
import { setEngineLoader } from './engine-bridge.ts';
import { ALLOW_WEBGL, SHOWCASE, TEST } from './env.ts';
import { initFullscreen } from './hud/fullscreen.ts';
import { mountLauncherHud } from './hud/launcher-shell.tsx';
import { menuOpen } from './hud/state.ts';
import { loadLegacy } from './legacy.ts';
import { offerContinue } from './save-store.ts';

type GpuNav = Navigator & { gpu?: { requestAdapter(): Promise<unknown> } };

const NO_WEBGPU_TEXT = '需要最新版浏览器（支持 WebGPU 的 Chrome / Edge / Safari / Firefox）';

async function hasWebGPU(): Promise<boolean> {
  const gpu = (navigator as GpuNav).gpu;
  return !!gpu && !!(await gpu.requestAdapter());
}

function hideLoading(el: HTMLElement | null): void {
  if (!el) return;
  el.style.opacity = '0';
  el.style.pointerEvents = 'none';
  setTimeout(() => el.remove(), 260);
}

function startTests(): void {
  menuOpen.value = false;
  setTimeout(() => void import('./selftest.ts').then((m) => m.runTests()), 50);
}

const loadPathDebug = async () =>
  debugViewOn(location.hash, 'path') ? new (await import('./debug-path-view.ts')).PathDebug() : null;
const loadGallery = () => import('./gallery.ts');

setEngineLoader(() =>
  import('./engine.ts').then((m) =>
    m.bootEngine({ eager: false, loadPathDebug, loadGallery, onTestStart: startTests }),
  ),
);

const loading = document.getElementById('loading') as HTMLElement;
const hud = document.getElementById('hud') as HTMLElement;
initFullscreen();

if (!ALLOW_WEBGL && !(await hasWebGPU())) {
  window.__noWebGPU = true;
  loading.textContent = NO_WEBGPU_TEXT;
} else if (TEST || SHOWCASE || ALLOW_WEBGL) {
  await import('./engine.ts').then((m) =>
    m.bootEngine({ eager: true, loadPathDebug, loadGallery, onTestStart: startTests }),
  );
} else {
  mountLauncherHud(hud);
  void offerContinue();
  void loadLegacy();
  window.__ready = true;
  hideLoading(loading);
}
