// Shared catalogue, orbit camera and playback controls. Input is scoped to the preview surface.
import './model-lab.css';
import { createInput, interceptKeys } from '@wc3dev/input';
import { EXHIBITS } from '../data/model-lab.ts';
import { SESSION } from '../hud/state.ts';
import { CAM } from '../render/camera.ts';
import { nightSnap } from '../weather/night-view.ts';
import { groundY } from '../world/heights.ts';
import { toggleLabNight, toggleLabSite } from './model-lab-fixture.ts';

const orbit = { siege: false, yaw: 0, pitch: 0.3, r: 10, index: 0 };
function frame() {
  const { x: home, z: base, frame: f } = EXHIBITS[orbit.index];
  const { yaw, pitch, r } = orbit;
  const a = EXHIBITS[orbit.index];
  const direction = 'building' in a && a.building === 'cc' ? 1 : -Math.sign(home);
  const x = orbit.siege ? home + 6 * direction : home;
  const z = base;
  const y = groundY(x, z) + (orbit.siege ? 4.2 : f[1]);
  const d = r * Math.cos(pitch);
  CAM.fix = { pos: [x + d * Math.sin(yaw), y + r * Math.sin(pitch), z + d * Math.cos(yaw)], at: [x, y, z] };
}
function navigate(root: HTMLElement) {
  const stage = document.createElement('div');
  stage.className = 'lab-stage';
  root.append(stage);
  createInput(stage, { orbit: ['mouse:left:drag'], zoom: ['wheel'] }).on({
    orbit: (g) => {
      orbit.yaw -= (g.x - g.px) * 0.006;
      orbit.pitch = Math.min(1.52, Math.max(0.02, orbit.pitch + (g.y - g.py) * 0.005));
      frame();
    },
    zoom: (g) => {
      orbit.r = Math.min(65, Math.max(1.1, orbit.r * Math.exp(g.wheel * 0.001)));
      frame();
    },
  });
}
function button(host: HTMLElement, text: string, run: () => void) {
  const b = document.createElement('button');
  b.textContent = text;
  b.type = 'button';
  b.onclick = () => {
    b.blur();
    run();
  };
  host.append(b);
  return b;
}
function catalog(root: HTMLElement, restore: () => void) {
  const nav = document.createElement('nav');
  root.append(nav);
  const page = 20;
  function choose(i: number) {
    const restart = orbit.siege && i !== orbit.index;
    orbit.index = (i + EXHIBITS.length) % EXHIBITS.length;
    const a = EXHIBITS[orbit.index];
    orbit.r = a.frame[0];
    orbit.yaw = a.frame[2];
    orbit.pitch = a.frame[3];
    buttons.forEach((b, k) => {
      b.hidden = Math.floor(k / page) !== Math.floor(orbit.index / page);
      b.setAttribute('aria-pressed', String(k === orbit.index));
    });
    if (restart) restore();
    else frame();
  }
  if (EXHIBITS.length > page)
    button(nav, '上一组', () =>
      choose(orbit.index < page ? EXHIBITS.length - 1 : Math.floor(orbit.index / page) * page - page),
    );
  const buttons = EXHIBITS.map((a, i) => button(nav, a.name, () => choose(i)));
  if (EXHIBITS.length > page)
    button(nav, '下一组', () =>
      choose(
        (Math.floor(orbit.index / page) + 1) * page >= EXHIBITS.length
          ? 0
          : (Math.floor(orbit.index / page) + 1) * page,
      ),
    );
  choose(
    Math.max(
      0,
      EXHIBITS.findIndex((a) => encodeURIComponent(a.name) === location.hash.slice(1)),
    ),
  );
  return choose;
}
function stage(fight: boolean) {
  const current = EXHIBITS[orbit.index];
  const siege =
    fight &&
    'building' in current &&
    (current.building === 'catapult' ||
      (current.building === 'dock' && current.level === 3) ||
      current.building === 'tower' ||
      (current.building === 'cc' && current.level === 3));
  const duel = EXHIBITS.findIndex((a) => 'overview' in a && a.overview === 'duel');
  return { site: siege ? orbit.index : undefined, index: fight && !siege && duel >= 0 ? duel : orbit.index };
}
export function labControls(reset: (siege?: number) => Promise<void>, engage: (siege?: number) => void): void {
  const root = document.createElement('section');
  root.id = 'model-lab';
  document.body.append(root);
  navigate(root);
  const choose = catalog(root, () => void restart(false));
  const tools = document.createElement('footer');
  root.append(tools);
  const tip = document.createElement('span');
  tip.textContent = '拖动旋转　滚轮缩放　← → 切换';
  tools.append(tip);
  let busy = false;
  function speed(s: number) {
    SESSION.speed = s;
    play.textContent = s ? '暂停' : '播放';
  }
  const play = button(tools, '播放', () => speed(SESSION.speed ? 0 : 1));
  button(tools, '半速', () => speed(0.5));
  button(tools, '昼夜', () => {
    toggleLabNight();
    nightSnap();
  });
  async function restart(fight: boolean) {
    if (busy) return;
    busy = true;
    try {
      const { site, index } = stage(fight);
      await reset(site);
      orbit.siege = site !== undefined;
      choose(index);
      if (orbit.siege) {
        orbit.r = 20;
        orbit.yaw = -0.22;
        orbit.pitch = 0.27;
        frame();
      }
      if (fight) engage(site);
      speed(fight ? 1 : 0);
    } finally {
      busy = false;
    }
  }
  button(tools, '重置', () => void restart(false));
  button(tools, '实战演示', () => void restart(true));
  interceptKeys((e) => {
    if (!['ArrowLeft', 'ArrowRight', 'Space', 'KeyH', 'KeyC'].includes(e.code)) return false;
    if (e.code === 'KeyC') toggleLabSite(EXHIBITS[orbit.index]);
    else if (e.code === 'KeyH') root.classList.toggle('clean');
    else if (e.code === 'Space') play.click();
    else choose(orbit.index + (e.code === 'ArrowLeft' ? -1 : 1));
    return true;
  });
  tip.textContent += '　C 地标归属　H 隐藏';
}
