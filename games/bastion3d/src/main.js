// init, menu, main loop.
import { devSnap } from '@wc3dev/devtools';
import { GU, NO_DRAW, TEST } from './util.js';
import {
  CAM,
  camera,
  camFocus,
  camUpdate,
  composer,
  groundAt,
  input,
  onResize,
  renderer,
  scene,
  vignettePass,
} from './render.js';
import { blobBegin, blobEnd, hpBegin, hpEnd, projView, stepFx } from './fx.js';
import { Z, ZS, zSpawn } from './zombies.ts';
import { frustumUpdate, zRender } from './zombie-view.js';
import { BLD, placeBuilding } from './buildings.ts';
import { bRenderBars, bView } from './building-view.js';
import { damagedBuildings } from './repair.ts';
import { setLevel } from './upgrade.ts';
import { SOL, uSpawn } from './units.ts';
import { sel } from './selection.ts';
import { uRender } from './unit-view.js';
import { G, newGame } from './game.ts';
import { boss, bossView } from './boss-view.js';
import { hudUpdate, mountHud } from './hud/hud.tsx';
import { setSpeed } from './hud/actions.ts';
import { menuOpen } from './hud/state.ts';
import { minimapBase } from './minimap.ts';
import { place, placeUpdate, startPlace } from './place.js';
import { controlsUiUpdate } from './controls.js';
import { fpsHook, runTests } from './selftest.js';
import { stateHash } from './state-hash.ts';
import { CMD, command } from './commands.ts';
import { presentEvents } from './present.js';
import { EV } from './events.ts';
import { replayGame, SIM_HZ, simStep } from './sim.ts';
import { loop, offerContinue } from './session.js';
import { saveGame, loadGame } from './save.ts';
function stepAndPresent(dt) {
  simStep(dt);
  presentEvents();
}
mountHud(document.getElementById('hud'));
minimapBase();
newGame(1);
onResize();
offerContinue();

// loop
let lastT = performance.now(),
  firstFrame = true;
function frame(now) {
  const rdt = Math.min(0.1, (now - lastT) / 1000);
  lastT = now;
  if (fpsHook) fpsHook(now);
  GU.uTime.value += rdt;
  if (G.started) {
    loop.advance(rdt * G.speed, stepAndPresent);
    presentEvents();
    stepFx(rdt * G.speed);
  } else stepFx(rdt);
  renderFrame(rdt);
  if (firstFrame) {
    firstFrame = false;
    window.__ready = true;
    const l = document.getElementById('loading');
    l.style.opacity = '0';
    l.style.pointerEvents = 'none'; // fading out: input already goes to the game
    setTimeout(() => l.remove(), 900);
    if (TEST) {
      menuOpen.value = false;
      setTimeout(runTests, 50);
    }
  }
  requestAnimationFrame(frame);
}
export function renderFrame(rdt) {
  const a = G.started ? loop.alpha : 1;
  camUpdate(rdt);
  camera.updateMatrixWorld();
  frustumUpdate();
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
  vignettePass.uniforms.uHurt.value = Math.max(0, vignettePass.uniforms.uHurt.value - rdt);
  hudUpdate(rdt);
  controlsUiUpdate();
  renderer.info.reset();
  if (!NO_DRAW) composer.render();
}
renderer.info.autoReset = false;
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
  snap: (name) => devSnap(renderer.domElement, name),
};
