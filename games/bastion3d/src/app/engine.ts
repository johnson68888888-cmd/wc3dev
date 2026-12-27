// Lazily loaded 3D WebGPU engine: mounts full battlefield HUD, warms pipelines, runs sim + render loop, sets __dbg.
// First: these start the model files and the bake shaders, which then run while the modules below wait for models.
import '../render/gltf.ts';
import '../render/bake.ts';
import '../world/splat.ts';
import './shaders-early.ts';

import { devSnap, perfHud } from '@wc3dev/devtools';
import { fxRandom, runFrames } from '@wc3dev/render';
import { playerDeputy } from '../ai/control-state.ts';
import { musicView } from '../audio/music-view.ts';
import { boss, bossView } from '../boss/boss-view.ts';
import { buildingHoverUpdate } from '../buildings/building-hover.ts';
import { bView } from '../buildings/building-view.ts';
import { BLD, placeBuilding } from '../buildings/buildings.ts';
import { bRenderBars } from '../buildings/health-bars.ts';
import { place, placeUpdate, startPlace, territoryFade } from '../buildings/place.ts';
import { setLevel } from '../buildings/upgrade.ts';
import { devMode, runCheat } from '../dev/dev-cheats.ts';
import { drawAwakening } from '../fx/awakening-view.ts';
import { blobBegin, blobEnd, hpBegin, hpEnd, projView } from '../fx/bars.ts';
import { floatsUpdate } from '../fx/float-text.ts';
import { stepFx } from '../fx/fx.ts';
import { hitstopScale } from '../fx/hitstop.ts';
import { presentEvents } from '../fx/present.ts';
import { lootAnnounce } from '../fx/present-gear.ts';
import { finishRites } from '../fx/ritual-batch.ts';
import { flushStrikes } from '../fx/strike-batch.ts';
import { lootHoverUpdate } from '../gear/loot-hover.ts';
import { lootLabelsUpdate } from '../gear/loot-labels.ts';
import { lootView } from '../gear/loot-view.ts';
import { flushRelics } from '../heroes/forge-relics.ts';
import { heroSpawned, heroUnit } from '../heroes/hero.ts';
import { glbHeroState } from '../heroes/hero-glb-view.ts';
import { shields } from '../heroes/rites-wall.ts';
import { announceSpeed, setSpeed } from '../hud/actions.ts';
import { hudUpdate, mountHud } from '../hud/hud.tsx';
import { menuOpen, SESSION } from '../hud/state.ts';
import { toast } from '../hud/toast.ts';
import { t } from '../i18n/t.ts';
import { controlsUiUpdate } from '../input/controls.ts';
import { gameBindings } from '../input/keymap.ts';
import { sel, selCenter } from '../input/selection.ts';
import { loadLegacy } from '../meta/legacy.ts';
import {
  CAM,
  camFocus,
  camUpdate,
  camZoomTo,
  frameDomBegin,
  frameDomEnd,
  frustumUpdate,
  groundAt,
  input,
  lockUpdate,
  viewFrustum,
} from '../render/camera.ts';
import { following } from '../render/camera-follow.ts';
import { drawPortrait } from '../render/portrait-studio.ts';
import { applyDetail, camera, post, renderer, scale, scene, setGfx } from '../render/render.ts';
import { GU } from '../render/uniforms.ts';
import { unpackBinary } from '../save/save-pack.ts';
import { offerContinue } from '../save/save-store.ts';
import { flushScars } from '../scar/stage.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { mapView, syncSites } from '../scenario/site-view.ts';
import { CMD, command } from '../sim/commands.ts';
import { EV } from '../sim/events.ts';
import { newGame } from '../sim/game.ts';
import { G, gameOver } from '../sim/game-state.ts';
import { replayGame, SIM_HZ, simStep } from '../sim/sim.ts';
import { treesView } from '../trees/trees.ts';
import { armyProbe, uRender } from '../units/unit-view.ts';
import { SOL, uSpawn } from '../units/units.ts';
import { nightView } from '../weather/night-view.ts';
import { weatherStep } from '../weather/weather-view.ts';
import { wind } from '../weather/wind-state.ts';
import { fogUpdate } from '../world/fog-tex.ts';
import { grassView } from '../world/grass.ts';
import { groundTiles } from '../world/ground.ts';
import { accountCrowd, crowdProbe } from '../zombies/crowd-compute.ts';
import { zRender } from '../zombies/zombie-view.ts';
import { Z, ZS, zSpawn } from '../zombies/zombies.ts';
import { battleProbe, battleProgress, renderFraction, tickBattle } from './battle.ts';
import {
  type EngineApi,
  type EngineBootOpts,
  type GalleryMod,
  loadTick,
  registerEngineHooks,
  setLoadedEngine,
} from './engine-bridge.ts';
import { NO_DRAW, SHOWCASE, TEST } from './env.ts';
import { initFocusPause } from './focus-pause.ts';
import { PREFS } from './prefs.ts';
import { allTextures, preparingMatch, rush } from './prepare.ts';
import { loop, replayFrame, SESSION_API, startGame } from './session.ts';
import { PICTURE } from './shader-stage.ts';
import { limitSpeed } from './speed.ts';

declare global {
  interface Window {
    /** console / e2e debugging handle */
    __dbg: ReturnType<typeof debugState>;
  }
}

let booted: EngineApi | null = null;
let galleryMod: GalleryMod | null = null;
let pathDebug: { frame(): void } | null = null;
let perf: ReturnType<typeof perfHud> = null;

let labStep: ((dt: number) => void) | undefined;
function renderFrame(rdt: number, hs = 1): void {
  frameDomBegin();
  const a = SESSION.started ? renderFraction(loop.alpha) : 1;
  const gdt = rdt * SESSION.speed * hs;
  const showing = galleryMod?.showcaseStep(rdt) ?? false;
  camUpdate(rdt, following.value ? selCenter() : null);
  lockUpdate();
  weatherStep(rdt);
  musicView();
  nightView(gdt, CAM.dist);
  camera.updateMatrixWorld();
  frustumUpdate();
  treesView(gdt);
  grassView();
  placeUpdate();
  pathDebug?.frame();
  territoryFade(rdt);
  fogUpdate();
  syncSites();
  hpBegin();
  blobBegin();
  zRender(a);
  uRender(rdt, showing ? rdt : gdt, a);
  bRenderBars();
  bView(gdt);
  projView(a);
  drawAwakening(a / SIM_HZ);
  flushRelics();
  finishRites();
  flushStrikes();
  flushScars();
  hpEnd();
  blobEnd();
  bossView(gdt, a);
  lootHoverUpdate();
  buildingHoverUpdate();
  controlsUiUpdate();
  lootView();
  mapView();
  if (import.meta.env.MODE === 'model-lab') labStep?.(rdt);
  lootLabelsUpdate(rdt);
  hudUpdate(rdt);
  floatsUpdate(rdt);
  frameDomEnd();
  drawFrame(rdt);
}
function drawFrame(rdt: number): void {
  renderer.info.reset();
  if (!NO_DRAW && !PICTURE.held) {
    groundTiles?.update(viewFrustum, crowdProbe.mode !== 'cpu');
    post.render();
    drawPortrait(rdt);
    if (perf) {
      accountCrowd();
      groundTiles?.record(renderer);
    }
  }
}
function frame(rdt: number): void {
  if (!SESSION.started && menuOpen.value && !SHOWCASE && !TEST) return;
  if (preparingMatch()) return;
  const hs = !SESSION.started || SESSION.replay || !SESSION.speed ? 1 : hitstopScale(rdt);
  GU.uTime.value += rdt * hs;
  const t0 = performance.now();
  let received = 0;
  if (SESSION.started) {
    if (SESSION.replay) replayFrame(rdt);
    else {
      const full = !!playerDeputy().army;
      SESSION.speed = limitSpeed(SESSION.speed, full);
      received = tickBattle(loop, rdt * SESSION.speed * hs, SESSION.speed);
      const ms = performance.now() - t0 + received;
      SESSION.speed = limitSpeed(SESSION.speed, full, ms, battleProgress());
    }
    presentEvents();
    stepFx(rdt * SESSION.speed * hs);
  } else stepFx(rdt);
  const t1 = performance.now();
  renderFrame(rdt, hs);
  perf?.span('sim', (t1 - t0 + received) * Math.min(1, 1 / 60 / rdt));
  perf?.span('cpu render', performance.now() - t1);
}
function debugState() {
  const display = { scene, camera, renderer, applyDetail, scale, camFocus, armyProbe };
  const { saveGame, loadGame, stateHash } = battleProbe;
  const persistence = { saveGame, loadGame, unpackBinary, stateHash, battle: battleProbe };
  return {
    G,
    LAYER,
    GU,
    fxRandom,
    wind,
    SESSION,
    Z,
    ZS,
    CAM,
    BLD,
    SOL,
    sel,
    ...display,
    simStep,
    SIM_HZ,
    replayGame,
    ...persistence,
    culling: crowdProbe,
    terrain: () => groundTiles?.inspect(),
    command,
    cheat: (line: string) => runCheat(line, devMode(location.search, navigator.webdriver), command),
    CMD,
    EV,
    newGame,
    startGame,
    gameOver,
    zSpawn,
    uSpawn,
    heroSpawned,
    heroUnit,
    shields: shields.mesh,
    hudUpdate,
    glbHeroState,
    placeBuilding,
    groundAt,
    boss,
    setSpeed,
    setLevel,
    startPlace,
    place,
    input,
    lootAnnounce,
    allTextures,
    snap: (name: string) => devSnap(renderer.domElement, name),
  };
}
function firstCallback(opts: EngineBootOpts): (() => void) | undefined {
  if (!opts.eager) return undefined;
  if (import.meta.env.MODE === 'model-lab')
    return () =>
      void import('../dev/model-lab.ts').then(async (m) => {
        labStep = await m.openLab();
      });
  if (import.meta.env.MODE === 'buildings')
    return () => void import('../dev/building-camp.ts').then((m) => m.previewCamp());
  if (TEST) return opts.onTestStart;
  return SHOWCASE ? () => galleryMod?.startShowcase() : undefined;
}

export { prepare } from './prepare.ts';

// from the import on, so a setting changed at the launcher while the world is readied behind it counts too
registerEngineHooks({
  applyGfx: setGfx,
  applyZoomTarget: (distance = CAM.tdist) => camZoomTo(distance),
  rebindInput: () => input.rebind(gameBindings()),
});

/** Initializes the 3D WebGPU engine, mounts the full battlefield HUD, and starts the frame loop. */
export async function bootEngine(opts: EngineBootOpts): Promise<EngineApi> {
  if (booted) return booted;
  if (!opts.eager) await loadTick(32, t`初始化显卡…`);
  await rush();
  mountHud(document.getElementById('hud') as HTMLElement);
  initFocusPause({
    state: () => ({ pref: PREFS.pauseOnBlur, started: SESSION.started, replay: SESSION.replay, speed: SESSION.speed }),
    pause: () => announceSpeed(0),
    remind: () => toast(t`已暂停`),
  });
  if (opts.eager) {
    void offerContinue();
    void loadLegacy();
  }
  perf = perfHud(renderer);
  if (opts.loadPathDebug) pathDebug = await opts.loadPathDebug();
  if ((SHOWCASE || TEST || import.meta.env.DEV) && opts.loadGallery) galleryMod = await opts.loadGallery();
  renderer.info.autoReset = false;
  runFrames(renderer, frame, {
    scale,
    perf,
    loading: opts.eager ? document.getElementById('loading') : null,
    first: firstCallback(opts),
  });
  window.__dbg = debugState();
  booted = SESSION_API;
  setLoadedEngine(booted);
  return booted;
}
