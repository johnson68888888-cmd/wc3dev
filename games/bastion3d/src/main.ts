// init, menu, main loop.
import './style/base.css';
import './style/top-bar.css';
import './style/bottom.css';
import './style/overlays.css';
import { devSnap, perfHud } from '@wc3dev/devtools';
import { warmUp } from '@wc3dev/render';
import { blobBegin, blobEnd, hpBegin, hpEnd, projView } from './bars.ts';
import { CAM, camFocus, camUpdate, groundAt, input } from './camera.ts';
import { NO_DRAW, TEST } from './env.ts';
import { stepFx } from './fx.ts';
import { applyDetail, camera, post, renderer, scale, scene } from './render.ts';
import './ground.ts';
import { treesView } from './trees.ts';
import './grass.ts';
import { GU } from './uniforms.ts';
import { Z, ZS, zSpawn } from './zombies.ts';
import { frustumUpdate, zRender } from './zombie-view.ts';
import { BLD, placeBuilding } from './buildings.ts';
import { bRenderBars, bView } from './building-view.ts';
import { damagedBuildings } from './repair.ts';
import { setLevel } from './upgrade.ts';
import { SOL, uSpawn } from './units.ts';
import { sel } from './selection.ts';
import { uRender } from './unit-view.ts';
import { G, newGame } from './game.ts';
import { boss, bossView } from './boss-view.ts';
import { hudUpdate, mountHud } from './hud/hud.tsx';
import { setSpeed } from './hud/actions.ts';
import { menuOpen } from './hud/state.ts';
import { minimapBase } from './minimap.ts';
import { place, placeUpdate, startPlace } from './place.ts';
import { controlsUiUpdate } from './controls.ts';
import { runTests } from './selftest.ts';
import { stateHash } from './state-hash.ts';
import { CMD, command } from './commands.ts';
import { presentEvents } from './present.ts';
import { EV } from './events.ts';
import { replayGame, SIM_HZ, simStep } from './sim.ts';
import { loop, offerContinue, startGame } from './session.ts';
import { saveGame, loadGame } from './save.ts';
declare global {
  interface Window {
    /** first frame drawn (e2e waits for it) */
    __ready?: boolean;
    /** console / e2e debugging handle */
    __dbg: Record<string, unknown>;
  }
}
function stepAndPresent(dt: number): void {
  simStep(dt);
  presentEvents();
}
mountHud(document.getElementById('hud') as HTMLElement);
minimapBase();
newGame(1);
offerContinue();

// loop
let lastT = performance.now(),
  firstFrame = true;
const perf = perfHud(renderer);
function frame(now: number): void {
  const ms = now - lastT;
  const rdt = Math.min(0.1, ms / 1000);
  scale.frame(ms);
  lastT = now;
  GU.uTime.value += rdt;
  const t0 = performance.now();
  if (G.started) {
    loop.advance(rdt * G.speed, stepAndPresent);
    presentEvents();
    stepFx(rdt * G.speed);
  } else stepFx(rdt);
  const t1 = performance.now();
  renderFrame(rdt);
  perf?.span('sim', t1 - t0);
  perf?.span('cpu render', performance.now() - t1);
  perf?.frame(ms);
  if (firstFrame) {
    firstFrame = false;
    window.__ready = true;
    hideLoading();
    if (TEST) {
      menuOpen.value = false;
      setTimeout(runTests, 50);
    }
  }
  requestAnimationFrame(frame);
}
function hideLoading(): void {
  const l = document.getElementById('loading');
  if (!l) return;
  l.style.opacity = '0';
  l.style.pointerEvents = 'none'; // fading out: input already goes to the game
  setTimeout(() => l.remove(), 900);
}
export function renderFrame(rdt: number): void {
  const a = G.started ? loop.alpha : 1;
  camUpdate(rdt);
  camera.updateMatrixWorld();
  frustumUpdate();
  treesView();
  placeUpdate();
  GU.uShowTerr.value += ((place.key ? 1 : 0) - GU.uShowTerr.value) * Math.min(1, rdt * 8);
  hpBegin();
  blobBegin();
  zRender(a);
  uRender(rdt, a);
  bRenderBars();
  bView(G.speed > 0 ? rdt * G.speed : 0);
  projView(a);
  hpEnd();
  blobEnd();
  bossView(G.speed > 0 ? rdt * G.speed : 0, a);
  hudUpdate(rdt);
  controlsUiUpdate();
  renderer.info.reset();
  if (!NO_DRAW) post.render();
}
renderer.info.autoReset = false;
// compile every pipeline (crowds, boss, fx, shadows) now, behind the loading screen, not when it first appears
if (!NO_DRAW) warmUp(scene, () => post.render());
requestAnimationFrame(frame);
// debugging handle (console): __dbg.G, __dbg.CAM ...
window.__dbg = {
  G,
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
  CMD,
  EV,
  stateHash,
  newGame,
  startGame,
  zSpawn,
  uSpawn,
  placeBuilding,
  groundAt,
  boss,
  setSpeed,
  setLevel,
  damagedBuildings,
  startPlace,
  place,
  input,
  snap: (name: string) => devSnap(renderer.domElement, name),
};
