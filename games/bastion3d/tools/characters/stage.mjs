// Inspect the packed models with the game's GPU skinning and pose functions outside the simulation.
import { Crowd, FIG_PIV } from '@wc3dev/figure';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { If, sin, uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import { loadWyrm, WYRM_POSE, wyrmGeo, wyrmMat } from '../../src/boss/wyrm-glb.ts';
import { ZT } from '../../src/data/zombies.ts';
import { installFigure } from '../../src/render/figure-glb.ts';
import { GU } from '../../src/render/uniforms.ts';
import { fireThrowPhase } from '../../src/units/firebearer-pose.ts';
import { guardPose, guardSwing } from '../../src/units/guard-pose.ts';
import { GUARD_RIG } from '../../src/units/guardsman-model.ts';
import { soldierPose } from '../../src/units/soldier-pose.ts';
import { FPIV } from '../../src/zombies/fatty-model.ts';
import { zombiePose } from '../../src/zombies/zombie-pose.ts';

const models = JSON.parse(document.querySelector('#actors').textContent);
const select = document.querySelector('select');
const note = document.querySelector('#note');
const buttons = document.querySelectorAll('button[value]');
const pause = document.querySelector('#pause');
for (const [id, m] of Object.entries(models)) select.add(new Option([id, m.name, '·', m.title].join(' '), id));
select.value = models['19C'] ? '19C' : Object.keys(models)[0];
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(34, innerWidth / innerHeight, 0.02, 100);
const renderer = new T.WebGPURenderer({ alpha: true, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
document.body.prepend(renderer.domElement);
const controls = new OrbitControls(camera, renderer.domElement);
const key = new T.DirectionalLight(0xffedce, 2.7);
key.position.set(-4, 6, 4);
const rim = new T.DirectionalLight(0x9fcfff, 3.2);
rim.position.set(3, 4, -3);
scene.add(key, rim, new T.HemisphereLight(0xfff8ee, 0xc2b5a5, 1.12));
const floor = new T.Mesh(
  new T.CircleGeometry(1.65, 96),
  new T.MeshStandardMaterial({ color: 0x26282a, roughness: 0.85 }),
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.04;
scene.add(floor);
const cache = new Map();
let actor;
let mode = 3;
let time = 0;
let paused = false;
function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}
function reset() {
  const dragon = select.value === '09B';
  controls.target.set(0, dragon ? 0 : 1.12, dragon ? -1 : 0);
  camera.position.set(...(dragon ? [8, 4, 18] : [1.6, 1.66, 5.6]));
  controls.update();
}
function choose(n) {
  mode = n;
  time = 0;
  for (const button of buttons) button.setAttribute('aria-pressed', String(Number(button.value) === mode));
}
const living = { '00C': 0, '01A': 1, '02C': 4, '03C': 3 };
const styles = { '12C': 1, '13A': 2, '14B': 3, '15B': 4, '16C': 1, '17B': 2, '18C': 2, '19C': 2 };
// Keep the face inside the halo, with a slow open-handed gesture between strikes.
function lament(a, m) {
  If(m.mode.greaterThan(2.5), () => {
    const breath = sin(GU.uTime.mul(1.55));
    a.lean.assign(breath.mul(0.026).add(0.045));
    a.headX.assign(breath.mul(0.085).add(0.08));
    a.headY.assign(sin(GU.uTime.mul(0.5)).mul(0.14));
    a.armLz.assign(breath.mul(0.07).add(0.29));
    a.armRz.assign(breath.mul(-0.07).sub(0.29));
    a.armL.assign(-0.25);
    a.armR.assign(-0.25);
    a.elbowL.assign(breath.mul(0.16).sub(0.63));
    a.elbowR.assign(breath.mul(0.16).sub(0.63));
  }).ElseIf(m.mode.lessThan(0.5), () => {
    a.lean.mulAssign(0.25);
    a.headX.mulAssign(0.35);
  });
}
async function buildActor(id) {
  if (id === '09B') {
    await loadWyrm();
    return { group: new T.Mesh(wyrmGeo, wyrmMat()) };
  }
  const crowd = new Crowd(new T.BoxGeometry(), new T.MeshBasicMaterial(), 1, { shadow: false });
  const undead = !(id in living);
  const style = styles[id] ?? 0;
  const run = uniform(Number(style === 1));
  const atk = uniform(ZT[style > 2 ? 0 : style].atk);
  const look = { piv: FIG_PIV, pose: soldierPose, rim: [0.075, 0.09, 0.11], zombie: undead };
  if (undead) {
    if (style === 2) look.piv = FPIV;
    look.pose = (a, m) => {
      zombiePose(a, m, run, atk);
      if (id === '19C') lament(a, m);
    };
  } else if (id === '02C') {
    look.piv = GUARD_RIG.piv;
    look.pose = guardPose;
  }
  await installFigure(crowd, models[id].url, look);
  return { crowd, style, undead, group: crowd.group };
}
async function load() {
  const id = select.value;
  select.disabled = true;
  note.textContent = '加载中…';
  if (actor) scene.remove(actor.group);
  if (!cache.has(id)) cache.set(id, await buildActor(id));
  actor = cache.get(id);
  scene.add(actor.group);
  floor.visible = !!actor.crowd;
  const labels = actor.crowd ? ['待机', '行走', '攻击', '倒地'] : ['悬停', '飞行', '吐息'];
  buttons.forEach((b, i) => {
    b.hidden = !labels[i];
    b.textContent = labels[i] ?? '';
  });
  reset();
  choose(3);
  note.textContent = id === '19C' ? '独立预览' : '';
  select.disabled = false;
}
function phase(id) {
  const t = time % 1.35;
  if (id === '02C') return guardSwing(t, 1.35 - t);
  if (id === '03C') return fireThrowPhase(t, 1.35 - t);
  return Math.max(0, 1 - 6 * t);
}
function updateFigure({ crowd, style, undead }) {
  crowd.begin();
  const m = crowd.next;
  m.x = m.y = m.z = m.yaw = 0;
  m.s = m.r = m.g = m.b = 1;
  m.ph = time * (undead ? speeds[style] : 6);
  m.mode = mode;
  m.mt = mode === 2 ? time % 2.5 : time;
  m.vr = 0.35;
  m.b0 = Number(!undead && mode === 0);
  m.b1 = undead ? style : Number(mode === 1);
  m.b2 = undead ? 0 : phase(select.value);
  m.b3 = living[select.value] ?? 0;
  crowd.add();
  crowd.end();
}
function updateDragon() {
  const ph = time * (mode === 0 ? 4 : 2);
  WYRM_POSE.beat.value = Math.sin(ph);
  WYRM_POSE.lag.value = Math.sin(ph - 0.9);
  WYRM_POSE.tail.value = ph * 0.75;
  WYRM_POSE.open.value = mode === 1 ? Math.max(0, Math.sin(time * 2)) : 0;
  WYRM_POSE.glow.value = 1 + WYRM_POSE.open.value;
}
const speeds = [4.2, 7.5, 3.2, 4.2, 4.2];
let last = performance.now();
function frame(now) {
  if (!paused) time += Math.min(0.06, (now - last) * 0.001);
  last = now;
  GU.uTime.value = time;
  if (actor.crowd) updateFigure(actor);
  else updateDragon();
  renderer.render(scene, camera);
}
function fail(error) {
  note.textContent = String(error).slice(0, 140);
  console.error(error);
}
async function start() {
  if (!navigator.gpu) throw Error('需要支持 WebGPU 的最新版浏览器');
  await renderer.init();
  if (!renderer.backend.isWebGPUBackend) throw Error('需要 WebGPU 显卡');
  const generator = new T.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = generator.fromScene(room, 0.04).texture;
  room.dispose();
  generator.dispose();
  scene.environmentIntensity = 0.52;
  resize();
  addEventListener('resize', resize);
  select.onchange = () => load().catch(fail);
  pause.onclick = () => {
    paused = !paused;
    pause.textContent = paused ? '播放' : '暂停';
  };
  document.querySelector('#reset').onclick = reset;
  for (const button of buttons) button.onclick = () => choose(Number(button.value));
  await load();
  await renderer.setAnimationLoop(frame);
}
start().catch(fail);
