// Shared catalogue, orbit camera and playback controls. Input is scoped to the preview surface.
import './model-lab.css';
import { createInput, interceptKeys } from '@wc3dev/input';
import { EXHIBITS } from '../data/model-lab.ts';
import { SESSION } from '../hud/state.ts';
import { CAM } from '../render/camera.ts';
import { groundY } from '../world/heights.ts';

const orbit = { yaw: 0, pitch: 0.3, r: 10, index: 0 };
function frame() {
  const { x, z, frame: f } = EXHIBITS[orbit.index];
  const { yaw, pitch, r } = orbit;
  const y = groundY(x, z) + f[1];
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
function catalog(root: HTMLElement) {
  const nav = document.createElement('nav');
  root.append(nav);
  const page = 18;
  function choose(i: number) {
    orbit.index = (i + EXHIBITS.length) % EXHIBITS.length;
    const a = EXHIBITS[orbit.index];
    const offset = 'site' in a ? EXHIBITS.slice(0, orbit.index).filter((e) => 'site' in e).length * 2.39996 : 0;
    orbit.r = a.frame[0];
    orbit.yaw = a.frame[2] + offset;
    orbit.pitch = a.frame[3];
    buttons.forEach((b, k) => {
      b.hidden = Math.floor(k / page) !== Math.floor(orbit.index / page);
      b.setAttribute('aria-pressed', String(k === orbit.index));
    });
    frame();
  }
  if (EXHIBITS.length > page) button(nav, '上一组', () => choose(Math.floor(orbit.index / page) * page - 1));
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
export function labControls(reset: () => Promise<void>, engage: () => void): void {
  const root = document.createElement('section');
  root.id = 'model-lab';
  document.body.append(root);
  navigate(root);
  const choose = catalog(root);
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
  async function restart(fight: boolean) {
    if (busy) return;
    busy = true;
    try {
      await reset();
      const duel = EXHIBITS.findIndex((a) => 'overview' in a && a.overview === 'duel');
      choose(fight && duel >= 0 ? duel : orbit.index);
      if (fight) engage();
      speed(fight ? 1 : 0);
    } finally {
      busy = false;
    }
  }
  button(tools, '重置', () => void restart(false));
  button(tools, '实战演示', () => void restart(true));
  interceptKeys((e) => {
    if (!['ArrowLeft', 'ArrowRight', 'Space', 'KeyH'].includes(e.code)) return false;
    if (e.code === 'KeyH') root.classList.toggle('clean');
    else if (e.code === 'Space') play.click();
    else choose(orbit.index + (e.code === 'ArrowLeft' ? -1 : 1));
    return true;
  });
  tip.textContent += '　H 隐藏';
}
