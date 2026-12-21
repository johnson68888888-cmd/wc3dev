// Shared catalogue, orbit camera and playback controls. Input is scoped to the preview surface.
import './model-lab.css';
import { createInput, interceptKeys } from '@wc3dev/input';
import { CALDERA, FLAME_AURA, isSpell, SPELLS } from '../data/caldera.ts';
import { CANYON_VIEW } from '../data/canyon-lab.ts';
import { EXHIBITS, type Exhibit } from '../data/model-lab.ts';
import { labCast, THORNWOOD_VIEW } from '../data/thornwood-lab.ts';
import { SESSION } from '../hud/state.ts';
import { CAM } from '../render/camera.ts';
import { nightSnap } from '../weather/night-view.ts';
import { groundY } from '../world/heights.ts';
import type { CanyonStage, Motion } from './canyon-stage.ts';
import { button, compareBar } from './lab-compare.ts';
import { toggleLabNight, toggleLabSite } from './model-lab-fixture.ts';

const orbit = { siege: false, yaw: 0, pitch: 0.3, r: 10, index: 0 };
function framing(motion: Motion) {
  const a = EXHIBITS[orbit.index];
  if ('actor' in a) {
    if (motion === 'Aura') return [23, 2.9, -0.13, 0.464] as const;
    if (isSpell(motion) || motion === 'Cast') return a.actor.spellView ?? a.frame;
    if (motion === 'Attack' || motion === 'Spar') return a.actor.strikeView ?? a.frame;
  }
  return a.frame;
}
function frame(canyon: CanyonStage) {
  const a = EXHIBITS[orbit.index];
  const { yaw, pitch, r } = orbit;
  const direction = 'building' in a && a.building === 'cc' ? 1 : -Math.sign(a.x);
  const aim = canyon.aim();
  const x = aim?.x ?? (orbit.siege ? a.x + 6 * direction : a.x);
  const z = aim?.z ?? a.z;
  const y = groundY(x, z) + (orbit.siege ? 4.2 : framing(canyon.motion)[1]);
  const d = r * Math.cos(pitch);
  CAM.fix = { pos: [x + d * Math.sin(yaw), y + r * Math.sin(pitch), z + d * Math.cos(yaw)], at: [x, y, z] };
}
function navigate(root: HTMLElement, canyon: CanyonStage) {
  const stage = document.createElement('div');
  stage.className = 'lab-stage';
  root.append(stage);
  createInput(stage, { orbit: ['mouse:left:drag'], zoom: ['wheel'] }).on({
    orbit: (g) => {
      orbit.yaw -= (g.x - g.px) * 0.006;
      orbit.pitch = Math.min(1.52, Math.max(0.02, orbit.pitch + (g.y - g.py) * 0.005));
      frame(canyon);
    },
    zoom: (g) => {
      orbit.r = Math.min(115, Math.max(1.1, orbit.r * Math.exp(g.wheel * 0.001)));
      frame(canyon);
    },
  });
}
function setPose(canyon: CanyonStage) {
  const a = EXHIBITS[orbit.index];
  const spar = 'actor' in a && canyon.motion === 'Spar';
  const [r, , yaw, pitch] = framing(canyon.motion);
  Object.assign(orbit, { r, yaw, pitch });
  if (a === CANYON_VIEW || a === THORNWOOD_VIEW) orbit.r = Math.max(r, 12 + (96 * innerHeight) / innerWidth);
  if (spar) {
    orbit.yaw = (orbit.yaw < 0 ? -1 : 1) * 1.24;
    orbit.r = Math.max(orbit.r * 1.14, a.actor.contact[2] * a.scale * 1.32);
    orbit.pitch = 0.31;
  }
  frame(canyon);
}

function catalog(root: HTMLElement, select: () => void) {
  const nav = document.createElement('nav');
  root.append(nav);
  const sections = [CANYON_VIEW, THORNWOOD_VIEW].map((a) => EXHIBITS.indexOf(a));
  const pages: number[][] = [];
  for (const [i] of EXHIBITS.entries()) {
    if (sections.includes(i)) {
      pages.push([]);
      continue;
    }
    if (!pages.length || (i < sections[0] && pages.at(-1)?.length === 20)) pages.push([]);
    pages[pages.length - 1].push(i);
  }
  let page = 0;
  function choose(i: number) {
    orbit.index = (i + EXHIBITS.length) % EXHIBITS.length;
    page = pages.findIndex((p) => p.includes(sections.includes(orbit.index) ? orbit.index + 1 : orbit.index));
    buttons.forEach((b, k) => {
      b.hidden = !sections.includes(k) && !pages[page].includes(k);
      b.setAttribute('aria-pressed', String(k === orbit.index));
    });
    select();
  }
  button(nav, '上一组', () => choose(pages[(page + pages.length - 1) % pages.length][0]));
  const buttons = EXHIBITS.map((a, i) => button(nav, a.name, () => choose(i)));
  for (const i of sections) {
    buttons[i].className = 'lab-canyon';
    nav.insertBefore(buttons[i], buttons[0]);
  }
  button(nav, '下一组', () => choose(pages[(page + 1) % pages.length][0]));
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
const auraPreview = encodeURIComponent(FLAME_AURA.name) === location.hash.slice(1);
export const initialExhibit = Math.max(
  0,
  EXHIBITS.findIndex((a) =>
    auraPreview ? 'model' in a && a.model === CALDERA : encodeURIComponent(a.name) === location.hash.slice(1),
  ),
);
export function inCanyon(index: number): boolean {
  const a = EXHIBITS[index];
  return a === CANYON_VIEW || a === THORNWOOD_VIEW || 'model' in a;
}
type Reset = (siege?: number, canyon?: boolean) => Promise<void>;
type Engage = (siege?: number) => void;

function playback(root: HTMLElement, canyon: CanyonStage, restart: (fight: boolean) => void) {
  const tools = document.createElement('footer');
  root.append(tools);
  const tip = document.createElement('span');
  tip.textContent = '拖动旋转　滚轮缩放　← → 切换　C 地标归属　H 隐藏';
  tools.append(tip);
  const rate = () => (canyon.group.visible ? canyon.rate : SESSION.speed);
  function speed(s: number) {
    if (canyon.group.visible) canyon.rate = s;
    else SESSION.speed = s;
    play.textContent = s ? '暂停' : '播放';
    half.setAttribute('aria-pressed', String(s === 0.5));
  }
  const compare = compareBar(tools, canyon);
  const actor = motionBar(tools, canyon, speed);
  const play = button(tools, '播放', () => speed(rate() ? 0 : 1));
  const half = button(tools, '半速', () => speed(rate() === 0.5 ? 1 : 0.5));
  button(tools, '昼夜', () => {
    toggleLabNight();
    nightSnap();
  });
  button(tools, '重置', () => restart(false));
  const capture = button(tools, '切换归属', () => canyon.toggle());
  const fight = button(tools, '实战演示', () => restart(true));
  function sync() {
    const a = EXHIBITS[orbit.index];
    tip.hidden = 'actor' in a;
    actor.show('actor' in a);
    compare.sync();
    fight.hidden = canyon.group.visible;
    capture.hidden = !('landmark' in a);
    speed(rate());
  }
  return { play, speed, sync, tick: actor.tick, compare };
}

/** A boss's own casts show only on that boss. */
const fits = (key: Motion, model: string) =>
  isSpell(key) || key === 'Aura' ? model === CALDERA : key !== 'Cast' || !!labCast(model);
function caption(a: Exhibit, [key, label]: readonly [Motion, string]): string {
  if (key === 'Cast') return ('model' in a && labCast(a.model)?.name) || label;
  return key === 'Attack' && 'actor' in a && a.actor.shot === 'grace' ? '施法' : label;
}
function motionBar(host: HTMLElement, canyon: CanyonStage, speed: (s: number) => void) {
  const choices: readonly [Motion, string][] = [
    ['Idle', '待机'],
    ['Walk', '行走'],
    ['Attack', '攻击'],
    ['Spar', '试打'],
    ['Aura', FLAME_AURA.name],
    ['Fissure', SPELLS.Fissure],
    ['Barrage', SPELLS.Barrage],
    ['Eruption', SPELLS.Eruption],
    ['Cast', ''],
  ];
  const buttons = choices.map(([key, label]) =>
    button(host, label, () => {
      const reframe = key === 'Spar' || canyon.motion === 'Spar' || framing(key)[0] !== framing(canyon.motion)[0];
      canyon.play(key);
      speed(canyon.rate || 1);
      if (reframe) setPose(canyon);
      else frame(canyon);
      show(true);
    }),
  );
  buttons[choices.findIndex((c) => c[0] === 'Aura')].title =
    `常驻 · ${FLAME_AURA.radius} 米内每秒扣 ${FLAME_AURA.flat} + ${FLAME_AURA.fraction * 100}% 最大生命 · 首领免疫`;
  const slider = document.createElement('input');
  slider.type = 'range';
  slider.min = '0';
  slider.max = '1000';
  slider.setAttribute('aria-label', '动作进度');
  slider.oninput = () => {
    speed(0);
    canyon.seek(slider.valueAsNumber / 1000);
  };
  host.append(slider);
  function show(on: boolean) {
    slider.hidden = !on;
    buttons.forEach((b, i) => {
      const a = EXHIBITS[orbit.index];
      const key = choices[i][0];
      const blocked = 'actor' in a && a.actor.pacific && (key === 'Attack' || key === 'Spar');
      b.textContent = caption(a, choices[i]);
      b.hidden = !on || !!blocked || !fits(key, 'model' in a ? a.model : '');
      b.setAttribute('aria-pressed', String(choices[i][0] === canyon.motion));
    });
  }
  function tick(dt: number) {
    canyon.step(dt);
    if (slider.hidden) return;
    slider.valueAsNumber = Math.round(canyon.fraction * 1000);
    if (canyon.motion === 'Walk') frame(canyon);
  }
  return { show, tick };
}

function keys(
  root: HTMLElement,
  canyon: CanyonStage,
  tools: ReturnType<typeof playback>,
  choose: (index: number) => void,
) {
  interceptKeys((e) => {
    switch (e.code) {
      case 'KeyV':
        if (!canyon.group.visible) return false;
        if (!e.repeat) tools.compare.toggle();
        break;
      case 'KeyC':
        if (canyon.group.visible) canyon.toggle();
        else toggleLabSite(EXHIBITS[orbit.index]);
        break;
      case 'KeyH':
        root.classList.toggle('clean');
        break;
      case 'Space':
        tools.play.click();
        break;
      case 'ArrowLeft':
      case 'ArrowRight':
        choose(orbit.index + (e.code === 'ArrowLeft' ? -1 : 1));
        break;
      default:
        return false;
    }
    return true;
  });
}

export function labControls(reset: Reset, engage: Engage, canyon: CanyonStage): (dt: number) => void {
  const root = document.createElement('section');
  root.id = 'model-lab';
  document.body.append(root);
  navigate(root, canyon);
  let busy = false;
  let inZone = inCanyon(initialExhibit);
  const tools = playback(root, canyon, (fight) => void restart(fight));
  function focus() {
    if ((orbit.siege || inZone !== inCanyon(orbit.index)) && !busy) return void restart(false);
    canyon.focus(EXHIBITS[orbit.index]);
    tools.sync();
    setPose(canyon);
  }
  const choose = catalog(root, focus);
  async function restart(fight: boolean) {
    if (busy) return;
    busy = true;
    try {
      const { site, index } = stage(fight);
      inZone = inCanyon(index);
      root.inert = true;
      await reset(site, inZone);
      canyon.reset();
      orbit.siege = site !== undefined;
      choose(index);
      if (orbit.siege) {
        Object.assign(orbit, { r: 20, yaw: -0.22, pitch: 0.27 });
        frame(canyon);
      }
      if (fight) engage(site);
      if (!canyon.group.visible) tools.speed(fight ? 1 : 0);
    } finally {
      busy = false;
      root.inert = false;
    }
  }
  keys(root, canyon, tools, choose);
  const first = EXHIBITS[initialExhibit];
  if (auraPreview) canyon.motion = 'Aura';
  else if ('actor' in first && first.actor.opening) canyon.motion = first.actor.opening;
  choose(initialExhibit);
  return tools.tick;
}
