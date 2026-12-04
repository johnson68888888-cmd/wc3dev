// init, menu, main loop.
import './selftest.js'; // legacy: keeps the old file evaluation order until sim / render are split (migration step 3)
import { devSnap } from '@wc3dev/devtools';
import { GU, TEST } from './util.js';
import {
  CAM,
  camera,
  camFocus,
  camUpdate,
  canvas,
  composer,
  groundAt,
  input,
  onResize,
  renderer,
  scene,
  vignettePass,
} from './render.js';
import { computeFlow, FLOW } from './flow.js';
import { createStepLoop } from '@wc3dev/core';
import { blobBegin, blobEnd, hpBegin, hpEnd, stepFx, stepProjs } from './fx.js';
import { frustumUpdate, Z, zRender, ZS, zSpawn, zUpdate } from './zombies.js';
import { BLD, bRenderBars, bUpdate, bView, placeBuilding } from './buildings.js';
import { damagedBuildings, repairCmd, setLevel, upgradeBuilding } from './upgrade.js';
import { sel, SOL, uOrder, uRender, uSpawn, uUpdate } from './units.js';
import { boss, bossRender, callWaveNow, G, gameUpdate, newGame } from './game.js';
import { $, miniBaseDraw, msg, setSpeed, uiUpdate } from './ui.js';
import { place, placeUpdate, startPlace } from './place.js';
import { controlsUiUpdate } from './controls.js';
import { fpsHook, runTests } from './selftest.js';
import { stateHash } from './state-hash.ts';
import { presentEvents, presentReset } from './present.js';
/** Fixed simulation rate; rendering runs at display rate (no interpolation yet, hence 60 Hz, not 20). */
export const SIM_HZ = 60;
const loop = createStepLoop(SIM_HZ, 12);
function stepAndPresent(dt) {
  simStep(dt);
  presentEvents();
}
/** One fixed simulation step. Emits events into EV; the caller presents or clears them. */
export function simStep(dt) {
  G.step++;
  G.time += dt;
  if (FLOW.dirty && G.time - FLOW.last >= 0.4) {
    computeFlow();
    FLOW.last = G.time;
  }
  gameUpdate(dt);
  bUpdate(dt);
  uUpdate(dt);
  zUpdate(dt);
  stepProjs(dt);
}
miniBaseDraw();
newGame(1);
onResize();

// menu
let chosenDiff = 1;
const diffButtons = document.querySelectorAll('[data-diff]');
for (const b of diffButtons) {
  b.addEventListener('click', () => {
    chosenDiff = +b.dataset.diff;
    for (const o of diffButtons) o.setAttribute('aria-pressed', String(o === b));
  });
}
function startGame() {
  newGame(chosenDiff, (Math.random() * 2 ** 31) | 0);
  presentReset();
  loop.reset();
  G.started = true;
  CAM.orbit = false;
  camFocus(0, 5);
  CAM.tdist = 42;
  CAM.tyaw = 0.55;
  $('menu').hidden = true;
  $('end').hidden = true;
  setSpeed(1);
  canvas.focus();
  msg('建造民居和伐木场发展经济，第一波尸潮 3 分钟后到来', 'good');
}
$('b-start').addEventListener('click', startGame);
$('b-again').addEventListener('click', startGame);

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
    const l = $('loading');
    l.style.opacity = '0';
    setTimeout(() => l.remove(), 900);
    if (TEST) {
      $('menu').hidden = true;
      setTimeout(runTests, 50);
    }
  }
  requestAnimationFrame(frame);
}
export function renderFrame(rdt) {
  camUpdate(rdt);
  camera.updateMatrixWorld();
  frustumUpdate();
  placeUpdate();
  GU.uShowTerr.value += ((place.key ? 1 : 0) - GU.uShowTerr.value) * Math.min(1, rdt * 8);
  hpBegin();
  blobBegin();
  zRender();
  uRender();
  bRenderBars();
  bView(G.speed > 0 ? rdt * G.speed : 0);
  hpEnd();
  blobEnd();
  bossRender(G.speed > 0 ? rdt * G.speed : 0);
  vignettePass.uniforms.uHurt.value = Math.max(0, vignettePass.uniforms.uHurt.value - rdt);
  uiUpdate(rdt);
  controlsUiUpdate();
  renderer.info.reset();
  composer.render();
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
  stateHash,
  newGame,
  zSpawn,
  uSpawn,
  uOrder,
  placeBuilding,
  groundAt,
  boss,
  setSpeed,
  setLevel,
  upgradeBuilding,
  repairCmd,
  damagedBuildings,
  callWaveNow,
  startPlace,
  place,
  input,
  snap: (name) => devSnap(renderer.domElement, name),
};
