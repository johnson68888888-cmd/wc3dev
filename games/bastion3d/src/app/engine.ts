// Lazily loaded 3D WebGPU engine: mounts full battlefield HUD, warms pipelines, runs sim + render loop, sets __dbg.
import { devSnap, perfHud } from '@wc3dev/devtools';
import { loadImage, runFrames, warmUp } from '@wc3dev/render';
import { blobBegin, blobEnd, hpBegin, hpEnd, projView } from '../fx/bars.ts';
import { stepFx } from '../fx/fx.ts';
import { finishRites } from '../fx/ritual-batch.ts';
import { flushStrikes } from '../fx/strike-batch.ts';
import { guardFx } from '../heroes/guard-fx.ts';
import {
  CAM,
  camFocus,
  camUpdate,
  frameDomBegin,
  frameDomEnd,
  frustumUpdate,
  groundAt,
  input,
  lockUpdate,
} from '../render/camera.ts';
import { following } from '../render/camera-follow.ts';
import { applyDetail, camera, post, renderer, scale, scene, setGfx } from '../render/render.ts';
import { NO_DRAW, SHOWCASE, TEST } from './env.ts';
import '../world/ground.ts';
import { treesView } from '../trees/trees.ts';
import { grassView } from '../world/grass.ts';
import '../world/grass.ts';
import { playerDeputy } from '../ai/control-state.ts';
import armorDetailUrl from '../assets/textures/armor-detail.webp';
import { musicView } from '../audio/music-view.ts';
import { boss, bossView, loadBossGlb } from '../boss/boss-view.ts';
import { loadWyrm } from '../boss/wyrm-glb.ts';
import { buildingHoverUpdate } from '../buildings/building-hover.ts';
import { bRenderBars, bView } from '../buildings/building-view.ts';
import { BLD, placeBuilding } from '../buildings/buildings.ts';
import { place, placeUpdate, startPlace, territoryFade } from '../buildings/place.ts';
import { damagedBuildings } from '../buildings/repair.ts';
import { setLevel } from '../buildings/upgrade.ts';
import { devMode, runCheat } from '../dev/dev-cheats.ts';
import { floatsUpdate } from '../fx/float-text.ts';
import { hitstopScale } from '../fx/hitstop.ts';
import { presentEvents } from '../fx/present.ts';
import { lootAnnounce } from '../fx/present-gear.ts';
import { lichChargeFx } from '../fx/present-wc3.ts';
import { lootHoverUpdate } from '../gear/loot-hover.ts';
import { lootLabelsUpdate } from '../gear/loot-labels.ts';
import { lootView } from '../gear/loot-view.ts';
import { heroSpawned, heroUnit } from '../heroes/hero.ts';
import { glbHeroState, loadGlbHeroes } from '../heroes/hero-glb-view.ts';
import { ARMOR_DETAIL } from '../heroes/hero-mat.ts';
import { announceSpeed, setSpeed } from '../hud/actions.ts';
import { hudUpdate, mountHud } from '../hud/hud.tsx';
import { menuOpen, SESSION } from '../hud/state.ts';
import { toast } from '../hud/toast.ts';
import { controlsUiUpdate } from '../input/controls.ts';
import { gameBindings } from '../input/keymap.ts';
import { sel, selCenter } from '../input/selection.ts';
import { loadLegacy } from '../meta/legacy.ts';
import { GU } from '../render/uniforms.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { offerContinue } from '../save/save-store.ts';
import { stateHash } from '../save/state-hash.ts';
import { mapView } from '../scenario/site-view.ts';
import { CMD, command } from '../sim/commands.ts';
import { EV } from '../sim/events.ts';
import { newGame } from '../sim/game.ts';
import { G, gameOver } from '../sim/game-state.ts';
import { replayGame, SIM_HZ, simStep } from '../sim/sim.ts';
import { loadSoldierModels, uRender } from '../units/unit-view.ts';
import { SOL, uSpawn } from '../units/units.ts';
import { nightView } from '../weather/night-view.ts';
import { weatherStep } from '../weather/weather-view.ts';
import { fogUpdate } from '../world/fog-tex.ts';
import { worldBuilding, worldView } from '../world/world.ts';
import { loadZombieModels, zRender } from '../zombies/zombie-view.ts';
import { Z, ZS, zSpawn } from '../zombies/zombies.ts';
import { simSpeed } from './boon-hold.ts';
import { type EngineApi, loadTick, registerEngineHooks, setLoadedEngine } from './engine-bridge.ts';
import { initFocusPause } from './focus-pause.ts';
import { hintsStep } from './hints.ts';
import { PREFS } from './prefs.ts';
import { loadNewest, loop, playReplay, replayFrame, saveReplay, setBeforeEnter, startGame } from './session.ts';
import { limitSpeed } from './speed.ts';

declare global {
  interface Window {
    /** console / e2e debugging handle */
    __dbg: Record<string, unknown>;
  }
}

interface GalleryMod {
  showcaseStep(dt: number): boolean;
  startShowcase(): void;
}

export interface EngineBootOpts {
  /** Eager mode (#test, #units, #webgl): builds default map and warms immediately behind #loading. */
  eager: boolean;
  loadPathDebug?: () => Promise<{ frame(): void } | null>;
  loadGallery?: () => Promise<GalleryMod>;
  onTestStart?: () => void;
}

let booted: EngineApi | null = null;
let warmed = false;
let galleryMod: GalleryMod | null = null;
let pathDebug: { frame(): void } | null = null;
let perf: ReturnType<typeof perfHud> = null;
/** Skinned GLB heroes and frost wyrm; awaited before warmUp so pipelines compile up front. */
let models: Promise<void> = Promise.resolve();

function stepAndPresent(dt: number): void {
  simStep(dt);
  presentEvents();
  if (!TEST) hintsStep(dt);
}

async function warmOnce(): Promise<void> {
  if (warmed || NO_DRAW) return;
  await loadTick(90, '编译着色器…');
  await models;
  warmUp(scene, () => post.renderAll());
  warmed = true;
}

/** The session speed, or 0 while the decree 3-choice holds the game (boon-hold.ts). */
const liveSpeed = (): number =>
  simSpeed(SESSION.speed, {
    pref: PREFS.pauseOnBoon,
    offered: G.boonOffer.length > 0,
    over: G.over,
    replay: SESSION.replay,
  });

function renderFrame(rdt: number, hs = 1): void {
  frameDomBegin();
  const a = SESSION.started ? loop.alpha : 1;
  const gdt = rdt * liveSpeed() * hs;
  const showing = galleryMod?.showcaseStep(rdt) ?? false;
  camUpdate(rdt, following.value ? selCenter() : null);
  lockUpdate();
  weatherStep(rdt);
  musicView();
  nightView(gdt);
  camera.updateMatrixWorld();
  frustumUpdate();
  treesView(gdt);
  grassView();
  placeUpdate();
  pathDebug?.frame();
  territoryFade(rdt);
  fogUpdate();
  hpBegin();
  blobBegin();
  zRender(a);
  uRender(rdt, showing ? rdt : gdt, a);
  bRenderBars();
  bView(gdt);
  projView(a);
  finishRites();
  flushStrikes();
  hpEnd();
  blobEnd();
  bossView(gdt, a);
  lootHoverUpdate();
  buildingHoverUpdate();
  controlsUiUpdate();
  lootView();
  mapView();
  lootLabelsUpdate(rdt);
  hudUpdate(rdt);
  floatsUpdate(rdt);
  frameDomEnd();
  renderer.info.reset();
  if (!NO_DRAW) post.render();
}

function frame(rdt: number): void {
  if (!SESSION.started && menuOpen.value && !SHOWCASE && !TEST) return;
  if (worldBuilding()) return;
  const hs = !SESSION.started || SESSION.replay || !liveSpeed() ? 1 : hitstopScale(rdt);
  GU.uTime.value += rdt * hs;
  const t0 = performance.now();
  if (SESSION.started) {
    if (SESSION.replay) replayFrame(rdt);
    else {
      const full = !!playerDeputy().army;
      SESSION.speed = limitSpeed(SESSION.speed, full);
      loop.advance(rdt * liveSpeed() * hs, stepAndPresent);
      SESSION.speed = limitSpeed(SESSION.speed, full, performance.now() - t0);
    }
    presentEvents();
    stepFx(rdt * liveSpeed() * hs);
  } else stepFx(rdt);
  const t1 = performance.now();
  renderFrame(rdt, hs);
  perf?.span('sim', (t1 - t0) * Math.min(1, 1 / 60 / rdt));
  perf?.span('cpu render', performance.now() - t1);
}

function exposeDebug(): void {
  window.__dbg = {
    G,
    SESSION,
    Z,
    ZS,
    CAM,
    BLD,
    SOL,
    sel,
    scene,
    camera,
    renderer,
    applyDetail,
    scale,
    camFocus,
    simStep,
    SIM_HZ,
    replayGame,
    saveGame,
    loadGame,
    command,
    cheat: (line: string) => runCheat(line, devMode(location.search, navigator.webdriver), command),
    CMD,
    EV,
    stateHash,
    newGame,
    startGame,
    gameOver,
    zSpawn,
    uSpawn,
    heroSpawned,
    heroUnit,
    guardFx,
    lichChargeFx,
    glbHeroState,
    placeBuilding,
    groundAt,
    boss,
    setSpeed,
    setLevel,
    damagedBuildings,
    startPlace,
    place,
    input,
    lootAnnounce,
    snap: (name: string) => devSnap(renderer.domElement, name),
  };
}

function firstCallback(opts: EngineBootOpts): (() => void) | undefined {
  if (!opts.eager) return undefined;
  if (import.meta.env.MODE === 'buildings')
    return () => void import('../dev/building-camp.ts').then((m) => m.previewCamp());
  if (TEST) return opts.onTestStart;
  return SHOWCASE ? () => galleryMod?.startShowcase() : undefined;
}

/** Initializes the 3D WebGPU engine, mounts the full battlefield HUD, and starts the frame loop. */
export async function bootEngine(opts: EngineBootOpts): Promise<EngineApi> {
  if (booted) return booted;
  if (!opts.eager) await loadTick(32, '初始化显卡…');
  models = Promise.all([loadGlbHeroes(), loadWyrm(), loadBossGlb(), loadSoldierModels(), loadZombieModels()]).then(
    () => undefined,
  );
  void loadImage(ARMOR_DETAIL, armorDetailUrl);
  registerEngineHooks({ applyGfx: setGfx, rebindInput: () => input.rebind(gameBindings()) });
  mountHud(document.getElementById('hud') as HTMLElement);
  initFocusPause({
    state: () => ({ pref: PREFS.pauseOnBlur, started: SESSION.started, replay: SESSION.replay, speed: SESSION.speed }),
    pause: () => announceSpeed(0),
    remind: () => toast('已暂停'),
  });
  setBeforeEnter(() => !warmed && !NO_DRAW, warmOnce);
  if (opts.eager) {
    newGame(1);
    await worldView();
    void offerContinue();
    void loadLegacy();
  }
  perf = perfHud(renderer);
  if (opts.loadPathDebug) pathDebug = await opts.loadPathDebug();
  if ((SHOWCASE || TEST || import.meta.env.DEV) && opts.loadGallery) galleryMod = await opts.loadGallery();
  renderer.info.autoReset = false;
  await models;
  if (opts.eager && !NO_DRAW) {
    warmUp(scene, () => post.renderAll());
    warmed = true;
  }
  runFrames(renderer, frame, {
    scale,
    perf,
    loading: opts.eager ? document.getElementById('loading') : null,
    first: firstCallback(opts),
  });
  exposeDebug();
  booted = { startGame, loadNewest, playReplay, saveReplay };
  setLoadedEngine(booted);
  return booted;
}
