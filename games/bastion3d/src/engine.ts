// Lazily loaded 3D WebGPU engine: mounts full battlefield HUD, warms pipelines, runs sim + render loop, sets __dbg.
import { devSnap, perfHud } from '@wc3dev/devtools';
import { loadImage, runFrames, warmUp } from '@wc3dev/render';
import { blobBegin, blobEnd, hpBegin, hpEnd, projView } from './bars.ts';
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
} from './camera.ts';
import { following } from './camera-follow.ts';
import { NO_DRAW, SHOWCASE, TEST } from './env.ts';
import { stepFx } from './fx.ts';
import { guardFx } from './guard-fx.ts';
import { applyDetail, camera, post, renderer, scale, scene, setGfx } from './render.ts';
import './ground.ts';
import { grassView } from './grass.ts';
import { treesView } from './trees.ts';
import './grass.ts';
import armorDetailUrl from './assets/textures/armor-detail.webp';
import { simSpeed } from './boon-hold.ts';
import { boss, bossView } from './boss-view.ts';
import { buildingHoverUpdate } from './building-hover.ts';
import { bRenderBars, bView } from './building-view.ts';
import { BLD, placeBuilding } from './buildings.ts';
import { CMD, command } from './commands.ts';
import { controlsUiUpdate } from './controls.ts';
import { devMode, runCheat } from './dev-cheats.ts';
import { type EngineApi, loadTick, registerEngineHooks, setLoadedEngine } from './engine-bridge.ts';
import { EV } from './events.ts';
import { floatsUpdate } from './float-text.ts';
import { initFocusPause } from './focus-pause.ts';
import { fogUpdate } from './fog-tex.ts';
import { newGame } from './game.ts';
import { G, gameOver } from './game-state.ts';
import { heroSpawned, heroUnit } from './hero.ts';
import { glbHeroState, loadGlbHeroes } from './hero-glb-view.ts';
import { ARMOR_DETAIL } from './hero-mat.ts';
import { hintsStep } from './hints.ts';
import { hitstopScale } from './hitstop.ts';
import { announceSpeed, setSpeed } from './hud/actions.ts';
import { hudUpdate, mountHud } from './hud/hud.tsx';
import { menuOpen, SESSION } from './hud/state.ts';
import { toast } from './hud/toast.ts';
import { BINDINGS } from './keymap.ts';
import { loadLegacy } from './legacy.ts';
import { lootHoverUpdate } from './loot-hover.ts';
import { lootLabelsUpdate } from './loot-labels.ts';
import { lootView } from './loot-view.ts';
import { musicView } from './music-view.ts';
import { nightView } from './night-view.ts';
import { place, placeUpdate, startPlace, territoryFade } from './place.ts';
import { PREFS } from './prefs.ts';
import { presentEvents } from './present.ts';
import { lootAnnounce } from './present-gear.ts';
import { lichChargeFx } from './present-wc3.ts';
import { damagedBuildings } from './repair.ts';
import { loadGame, saveGame } from './save.ts';
import { offerContinue } from './save-store.ts';
import { sel, selCenter } from './selection.ts';
import { loadNewest, loop, playReplay, replayFrame, saveReplay, setBeforeEnter, startGame } from './session.ts';
import { replayGame, SIM_HZ, simStep } from './sim.ts';
import { stateHash } from './state-hash.ts';
import { GU } from './uniforms.ts';
import { uRender } from './unit-view.ts';
import { SOL, uSpawn } from './units.ts';
import { setLevel } from './upgrade.ts';
import { weatherStep } from './weather-view.ts';
import { worldBuilding, worldView } from './world.ts';
import { loadWyrm } from './wyrm-glb.ts';
import { zRender } from './zombie-view.ts';
import { Z, ZS, zSpawn } from './zombies.ts';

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

function renderFrame(rdt: number): void {
  frameDomBegin();
  const a = SESSION.started ? loop.alpha : 1;
  const gdt = rdt * liveSpeed();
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
  hpEnd();
  blobEnd();
  bossView(gdt, a);
  lootHoverUpdate();
  buildingHoverUpdate();
  controlsUiUpdate();
  lootView();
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
  GU.uTime.value += rdt;
  const t0 = performance.now();
  if (SESSION.started) {
    const hs = SESSION.replay ? 1 : hitstopScale(rdt);
    if (SESSION.replay) replayFrame(rdt);
    else loop.advance(rdt * liveSpeed() * hs, stepAndPresent);
    presentEvents();
    stepFx(rdt * liveSpeed() * hs);
  } else stepFx(rdt);
  const t1 = performance.now();
  renderFrame(rdt);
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
  if (TEST) return opts.onTestStart;
  return SHOWCASE ? () => galleryMod?.startShowcase() : undefined;
}

/** Initializes the 3D WebGPU engine, mounts the full battlefield HUD, and starts the frame loop. */
export async function bootEngine(opts: EngineBootOpts): Promise<EngineApi> {
  if (booted) return booted;
  if (!opts.eager) await loadTick(32, '初始化显卡…');
  models = Promise.all([loadGlbHeroes(), loadWyrm()]).then(() => undefined);
  void loadImage(ARMOR_DETAIL, armorDetailUrl);
  registerEngineHooks({ applyGfx: setGfx, rebindInput: () => input.rebind(BINDINGS) });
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
