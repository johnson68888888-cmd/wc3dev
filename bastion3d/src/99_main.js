// 99_main.js - init, menu, main loop.
function simStep(dt) {
  G.time += dt;
  if (flowDirty && G.time - flowLast >= 0.4) { computeFlow(); flowLast = G.time; }
  gameUpdate(dt); bUpdate(dt); uUpdate(dt); zUpdate(dt); stepFx(dt);
}
miniBaseDraw();
newGame(1);
onResize();

// menu
let chosenDiff = 1;
document.querySelectorAll('[data-diff]').forEach(b => b.addEventListener('click', () => {
  chosenDiff = +b.dataset.diff; document.querySelectorAll('[data-diff]').forEach(o => o.setAttribute('aria-pressed', String(o === b)));
}));
function startGame() {
  newGame(chosenDiff); G.started = true; CAM.orbit = false; camFocus(0, 5); CAM.tdist = 42; CAM.tyaw = 0.55;
  $('menu').hidden = true; $('end').hidden = true; setSpeed(1); canvas.focus();
  msg('建造民居和伐木场发展经济，第一波尸潮 3 分钟后到来', 'good');
}
$('b-start').addEventListener('click', startGame);
$('b-again').addEventListener('click', startGame);

// loop
let lastT = performance.now(), firstFrame = true;
function frame(now) {
  function renderFrame(rdt) {
  camUpdate(rdt);
  camera.updateMatrixWorld(); frustumUpdate();
  placeUpdate();
  GU.uShowTerr.value += ((place.key ? 1 : 0) - GU.uShowTerr.value) * Math.min(1, rdt * 8);
  hpBegin(); blobBegin(); zRender(); uRender(); bRenderBars(); hpEnd(); blobEnd();
  bossRender(G.speed > 0 ? rdt * G.speed : 0);
  vignettePass.uniforms.uHurt.value = Math.max(0, vignettePass.uniforms.uHurt.value - rdt);
  uiUpdate(rdt);
  renderer.info.reset();
  composer.render();
}
renderer.info.autoReset = false;
requestAnimationFrame(frame);
  const rdt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
  if (fpsHook) fpsHook(now);
  GU.uTime.value += rdt;
  if (G.started && G.speed > 0) { let left = rdt * G.speed; while (left > 1e-6) { const d = Math.min(0.05, left); simStep(d); left -= d; } }
  else if (!G.started) stepFx(rdt);
  renderFrame(rdt);
  if (firstFrame) {
    firstFrame = false; window.__ready = true;
    const l = $('loading'); l.style.opacity = '0'; setTimeout(() => l.remove(), 900);
    if (TEST) { $('menu').hidden = true; setTimeout(runTests, 50); }
  }
}
function renderFrame(rdt) {
  camUpdate(rdt);
  camera.updateMatrixWorld(); frustumUpdate();
  placeUpdate();
  GU.uShowTerr.value += ((place.key ? 1 : 0) - GU.uShowTerr.value) * Math.min(1, rdt * 8);
  hpBegin(); blobBegin(); zRender(); uRender(); bRenderBars(); hpEnd(); blobEnd();
  bossRender(G.speed > 0 ? rdt * G.speed : 0);
  vignettePass.uniforms.uHurt.value = Math.max(0, vignettePass.uniforms.uHurt.value - rdt);
  uiUpdate(rdt);
  renderer.info.reset();
  composer.render();
}
renderer.info.autoReset = false;
requestAnimationFrame(frame);
// debugging handle (console): __dbg.G, __dbg.CAM ...
window.__dbg = { G, Z, ZS, CAM, BLD, SOL, sel, scene, camera, renderer, camFocus, simStep, newGame, zSpawn, uSpawn, placeBuilding, groundAt, boss, setSpeed, callWaveNow };
