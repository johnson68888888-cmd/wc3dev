// Inspect the packed models with the game's GPU skinning and pose functions outside the simulation.

import { Crowd, FIG_PIV } from '@wc3dev/figure';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { fract, If, sin, smoothstep, uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import { loadWyrm } from '../../src/boss/wyrm-glb.ts';
import { aimBreath, flapWyrm, makeWyrmRig } from '../../src/boss/wyrm-motion.ts';
import { Z_TRACKS } from '../../src/data/motion/tracks.ts';
import { UDEF } from '../../src/data/units.ts';
import { ZT } from '../../src/data/zombies.ts';
import { installFigure } from '../../src/render/figure-glb.ts';
import { GU } from '../../src/render/uniforms.ts';
import { fireThrowPhase } from '../../src/units/firebearer-pose.ts';
import { guardPose, guardSwing } from '../../src/units/guard-pose.ts';
import { GUARD_RIG } from '../../src/units/guardsman-model.ts';
import { shotEnvelope, soldierPose } from '../../src/units/soldier-pose.ts';
import { FPIV } from '../../src/zombies/fatty-model.ts';
import { motionAtlas } from '../../src/zombies/zombie-attack-pose.ts';
import { zombiePose } from '../../src/zombies/zombie-pose.ts';
import { lament } from './lament.mjs';
import { cast, rigged } from './mocap.mjs';

const models = JSON.parse(document.querySelector('#actors').textContent);
const select = document.querySelector('header select');
const note = document.querySelector('#note');
const buttons = document.querySelectorAll('button[value]');
const speed = document.querySelector('#speed');
const scrub = document.querySelector('#scrub');
const pause = document.querySelector('#pause');
Object.assign(models, cast);
for (const [id, m] of Object.entries(models).sort(([a], [b]) => a.localeCompare(b)))
  select.add(new Option([id, m.name, '·', m.title].join(' '), id));
select.value = models['00C'] ? '00C' : select.options[0].value;
const scene = new T.Scene();
scene.background = new T.Color(0x252e33);
const camera = new T.PerspectiveCamera(34, innerWidth / innerHeight, 0.02, 100);
const renderer = new T.WebGPURenderer({ alpha: true, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
document.body.prepend(renderer.domElement);
const controls = new OrbitControls(camera, renderer.domElement);
const key = new T.DirectionalLight(0xffedce, 2.7);
key.position.set(-4, 6, 4);
key.castShadow = true;
key.shadow.mapSize.set(1536, 1536);
Object.assign(key.shadow.camera, { left: -2.8, right: 2.8, top: 2.8, bottom: -2.8, near: 0.2, far: 16 });
key.shadow.camera.updateProjectionMatrix();
key.shadow.normalBias = 0.012;
key.shadow.bias = -0.00025;
renderer.shadowMap.enabled = true;
const rim = new T.DirectionalLight(0x9fcfff, 3.2);
rim.position.set(3, 4, -3);
scene.add(key, rim, new T.HemisphereLight(0xfff8ee, 0xc2b5a5, 1.12));
const floor = new T.Mesh(
  new T.CircleGeometry(1.65, 96),
  new T.MeshStandardMaterial({ color: 0x26282a, roughness: 0.85 }),
);
floor.receiveShadow = true;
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
  const king = select.value === '19';
  const dragon = select.value === '09B';
  controls.target.set(0, dragon ? 0 : king ? 1.38 : 1.12, dragon ? -1 : 0);
  camera.position.set(...(dragon ? [8, 4, 18] : king ? [2.35, 2.3, 7.3] : [1.6, 1.66, 5.6]));
  controls.update();
}
function choose(n) {
  mode = n;
  time = 0;
  paused = false;
  pause.textContent = '暂停';
  for (const button of buttons) button.setAttribute('aria-pressed', String(Number(button.value) === mode));
}
const keys = { '00C': 'ranger', '01A': 'sniper', '02C': 'guardsman', '03C': 'firebearer' };
const living = { '00C': 0, '01A': 1, '02C': 4, '03C': 3 };
const styles = { '12C': 1, '13A': 2, '14B': 3, '15B': 4, '16C': 1, '17B': 2, '18C': 2, '19C': 2 };
const angel = motionAtlas([lament]);
async function buildActor(id) {
  if (cast[id]) return rigged(cast[id].key);
  if (id === '09B') {
    await loadWyrm();
    const rig = makeWyrmRig();
    const group = new T.Group();
    group.add(rig.root, ...rig.beams);
    return { group, rig, periods: [3.5, 2.4, 1, 5], contact: 0.55 };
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
      zombiePose(a, m, run, atk, id === '19C' ? angel : undefined);
      if (id === '19C') {
        const u = fract(m.mt.div(atk).add(m.vr));
        const open = smoothstep(0.12, 0.46, u).mul(smoothstep(0.55, 0.91, u).oneMinus());
        a.cape.assign(sin(GU.uTime.mul(1.6)).mul(0.075).add(0.17));
        If(m.mode.equal(1), () => a.cape.addAssign(open.mul(0.64)));
        If(m.mode.equal(0), () => {
          a.lean.mulAssign(0.25);
          a.headX.mulAssign(0.35);
        });
        If(m.mode.equal(2), () => a.cape.assign(0));
      }
    };
  } else if (id === '02C') {
    look.piv = GUARD_RIG.piv;
    look.pose = guardPose;
  }
  await installFigure(crowd, models[id].url, look);
  const track = undead && id !== '19C' ? Number(id.slice(0, 2)) - 10 : 0;
  const seconds = id === '19C' ? lament.seconds : Z_TRACKS[track].seconds;
  const rate = undead ? atk.value : UDEF[keys[id]].rate;
  return {
    crowd,
    style,
    undead,
    group: crowd.group,
    track,
    seconds,
    periods: [1, rate, 2.5, undead ? seconds : 6],
    contact: 0.55,
  };
}
async function load() {
  const id = select.value;
  select.disabled = true;
  note.textContent = '加载中…';
  if (actor) scene.remove(actor.group);
  if (!cache.has(id)) cache.set(id, await buildActor(id));
  actor = cache.get(id);
  actor.group.traverse((o) => {
    if (o.isMesh) o.castShadow = id !== '09B';
  });
  scene.add(actor.group);
  floor.visible = id !== '09B';
  const labels = floor.visible ? ['待机', '行走', '攻击', '倒地'] : ['悬停', '飞行', '吐息'];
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
  const period = actor.periods[1];
  const t = (time + 0.45 * period) % period;
  if (id === '02C') return guardSwing(t, period - t);
  if (id === '03C') return fireThrowPhase(t, period - t);
  return shotEnvelope(t, id === '01A');
}
function updateFigure({ crowd, style, undead, track, seconds }) {
  crowd.begin();
  const m = crowd.next;
  m.x = m.y = m.z = m.yaw = 0;
  m.s = m.r = m.g = m.b = 1;
  m.ph = time * (undead ? speeds[style] : 6);
  m.mode = mode;
  m.mt = mode === 2 ? time % 2.5 : time;
  m.vr = undead ? 0 : 0.35;
  m.b0 = Number(!undead && mode === 0);
  m.b1 = undead ? style : Number(mode === 1);
  m.b2 = undead ? 0 : phase(select.value);
  m.b3 = living[select.value] ?? track;
  if (undead && mode === 3) m.mt = 1 / seconds;
  crowd.add();
  crowd.end();
}
function updateDragon() {
  const rig = actor.rig;
  const ph = time * (mode === 0 ? 5.4 : 3.8);
  const bt = mode === 1 ? (time % 2.4) - 0.93 : 1;
  const charge = mode === 1 ? Math.max(0, 1 - Math.abs(bt + 0.12) / 0.56) : 0;
  rig.root.position.y = Math.sin(ph - 0.35) * 0.28 + charge * 0.28;
  rig.root.rotation.x = 0.09 * Math.sin(ph - 0.5) - 0.13 * charge;
  rig.root.rotation.z = 0.08 * Math.sin(ph * 0.44);
  flapWyrm(rig, ph, bt, 1 + charge * 0.46);
  aimBreath(rig, 0, -2.3, 4.25, bt);
}
const speeds = [4.2, 7.5, 3.2, 4.2, 4.2];
let last = performance.now();
function period() {
  return actor.periods?.[mode] ?? 3;
}
function frame(now) {
  if (select.disabled) return;
  if (!paused) time += speed.value * Math.min(0.06, (now - last) * 0.001);
  last = now;
  if (!paused) scrub.value = (time / period()) % 1;
  GU.uTime.value = time;
  if (actor.crowd) updateFigure(actor);
  else if (actor.pose) actor.pose(mode, time);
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
  scrub.oninput = () => {
    paused = true;
    pause.textContent = '播放';
    time = period() * Number(scrub.value);
  };
  document.querySelector('#hit').onclick = () => {
    choose(1);
    paused = true;
    time = actor.periods[1] * actor.contact;
    scrub.value = actor.contact;
    pause.textContent = '播放';
  };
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
