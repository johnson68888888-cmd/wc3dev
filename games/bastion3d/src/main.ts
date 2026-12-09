// Entry: mounts the HUD, warms pipelines, runs sim + presentation + render per frame, sets the __dbg handle.
import './errors.ts';
import './style/base.css';
import './style/top-bar.css';
import './style/bottom.css';
import './style/sel-panel.css';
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
import './style/save-slots.css';
import './style/follow.css';
import './style/replay.css';
import './style/float-text.css';
import './style/loot-names.css';
import './style/alert-edge.css';
import './style/settings.css';
import './style/settings-info.css';
import './style/banner.css';
import './style/hint.css';
import { devSnap, perfHud } from '@wc3dev/devtools';
import { runFrames, warmUp } from '@wc3dev/render';
import { blobBegin, blobEnd, hpBegin, hpEnd, projView } from './bars.ts';
import { CAM, camFocus, camUpdate, frustumUpdate, groundAt, input, lockUpdate } from './camera.ts';
import { following } from './camera-follow.ts';
import { NO_DRAW, SHOWCASE, TEST } from './env.ts';
import { stepFx } from './fx.ts';
import { guardFx } from './guard-fx.ts';
import { applyDetail, camera, post, renderer, scale, scene } from './render.ts';
import './ground.ts';
import { grassView } from './grass.ts';
import { treesView } from './trees.ts';
import './grass.ts';
import { boss, bossView } from './boss-view.ts';
import { buildingHoverUpdate } from './building-hover.ts';
import { bRenderBars, bView } from './building-view.ts';
import { BLD, placeBuilding } from './buildings.ts';
import { CMD, command } from './commands.ts';
import { controlsUiUpdate } from './controls.ts';
import { debugViewOn } from './debug-path-logic.ts';
import { devMode, runCheat } from './dev-cheats.ts';
import { EV } from './events.ts';
import { floatsUpdate } from './float-text.ts';
import { initFocusPause } from './focus-pause.ts';
import { fogUpdate } from './fog-tex.ts';
import { newGame } from './game.ts';
import { G, gameOver } from './game-state.ts';
import { heroSpawned, heroUnit } from './hero.ts';
import { hintsStep } from './hints.ts';
import { announceSpeed, setSpeed } from './hud/actions.ts';
import { hudUpdate, mountHud } from './hud/hud.tsx';
import { menuOpen, SESSION } from './hud/state.ts';
import { toast } from './hud/toast.ts';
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
import { damagedBuildings } from './repair.ts';
import { loadGame, saveGame } from './save.ts';
import { sel, selCenter } from './selection.ts';
import { loop, offerContinue, replayFrame, startGame } from './session.ts';
import { replayGame, SIM_HZ, simStep } from './sim.ts';
import { smokeView } from './smoke-view.ts';
import { stateHash } from './state-hash.ts';
import { GU } from './uniforms.ts';
import { uRender } from './unit-view.ts';
import { SOL, uSpawn } from './units.ts';
import { setLevel } from './upgrade.ts';
import { weatherStep } from './weather-view.ts';
import { worldBuilding, worldView } from './world.ts';
import { zRender } from './zombie-view.ts';
import { Z, ZS, zSpawn } from './zombies.ts';

declare global {
  interface Window {
    /** console / e2e debugging handle */
    __dbg: Record<string, unknown>;
  }
}
function stepAndPresent(dt: number): void {
  simStep(dt);
  presentEvents();
  if (!TEST) hintsStep(dt);
}
mountHud(document.getElementById('hud') as HTMLElement);
newGame(1);
await worldView();
void offerContinue();
initFocusPause({
  state: () => ({ pref: PREFS.pauseOnBlur, started: SESSION.started, replay: SESSION.replay, speed: SESSION.speed }),
  pause: () => announceSpeed(0),
  remind: () => toast('已暂停'),
});
void loadLegacy();

const perf = perfHud(renderer);
// dev overlay: loaded and built only when the hash asks (#debug=path)
const pathDebug = debugViewOn(location.hash, 'path') ? new (await import('./debug-path-view.ts')).PathDebug() : null;
// dev-only gallery (#units, console handles) and self-test (#test) stay out of the production bundle
const gallery = SHOWCASE || TEST || import.meta.env.DEV ? await import('./gallery.ts') : null;
function frame(rdt: number): void {
  // a map change bakes its splat map on the GPU: frames drawn meanwhile only queue behind it (software GL: 20 s of
  // bake took 80 s with the game drawing), and the sim waits for the new map's view anyway
  if (worldBuilding()) return;
  GU.uTime.value += rdt;
  const t0 = performance.now();
  if (SESSION.started) {
    if (SESSION.replay) replayFrame(rdt);
    else loop.advance(rdt * SESSION.speed, stepAndPresent);
    presentEvents();
    stepFx(rdt * SESSION.speed);
  } else stepFx(rdt);
  const t1 = performance.now();
  renderFrame(rdt);
  // sim runs per game second, not per frame: a GPU-bound frame catches up several steps, so 'sim' is scaled to the
  // cost it would add to a 60 fps frame (the budget's rate)
  perf?.span('sim', (t1 - t0) * Math.min(1, 1 / 60 / rdt));
  perf?.span('cpu render', performance.now() - t1);
}
function startTests(): void {
  menuOpen.value = false;
  setTimeout(() => void import('./selftest.ts').then((m) => m.runTests()), 50);
}
function renderFrame(rdt: number): void {
  const a = SESSION.started ? loop.alpha : 1;
  const gdt = rdt * SESSION.speed; // game time: frozen while paused
  gallery?.showcaseStep(rdt);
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
  uRender(rdt, a);
  bRenderBars();
  bView(gdt);
  smokeView(gdt);
  projView(a);
  hpEnd();
  blobEnd();
  bossView(gdt, a);
  lootHoverUpdate();
  buildingHoverUpdate();
  lootView();
  lootLabelsUpdate();
  hudUpdate(rdt);
  floatsUpdate(rdt);
  controlsUiUpdate();
  renderer.info.reset();
  if (!NO_DRAW) post.render();
}
renderer.info.autoReset = false;
// compile every pipeline (crowds, boss, fx, shadows) now, behind the loading screen, not when it first appears
if (!NO_DRAW) warmUp(scene, () => post.renderAll());
runFrames(renderer, frame, {
  scale,
  perf,
  loading: document.getElementById('loading'),
  first: TEST ? startTests : SHOWCASE ? () => gallery?.startShowcase() : undefined,
});
// debugging handle (console): __dbg.G, __dbg.CAM ...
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
