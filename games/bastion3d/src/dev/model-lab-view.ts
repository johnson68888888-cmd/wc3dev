// Shared catalogue, orbit camera and playback controls. Input is scoped to the preview surface.
import { Snd } from '../audio/sound.ts';
import { CALDERA, CAST_TIME, FLAME_AURA, isSpell, SPELLS } from '../data/caldera.ts';
import { LORD_CUES, soundDue } from '../data/caldera-sound.ts';
import { CANYON_VIEW } from '../data/canyon-lab.ts';
import { PAGE_EXHIBITS as EXHIBITS, type Exhibit, SHELVES } from '../data/model-lab.ts';
import { THORNWOOD_VIEW } from '../data/thornwood-lab.ts';
import { SESSION } from '../hud/state.ts';
import type { CanyonStage } from './canyon-stage.ts';
import { button, compareBar } from './lab-compare.ts';
import { LabFrame } from './lab-frame.ts';
import { caption, fits, type Motion, skillOf } from './lab-motions.ts';
import { orbit, orbitAt } from './lab-orbit.ts';
import { toggleLabSite } from './model-lab-fixture.ts';

const shown = { siege: false, index: 0 };
function framing(motion: Motion) {
  const a = EXHIBITS[shown.index];
  if ('actor' in a) {
    if (motion === 'Aura') return [23, 2.9, -0.13, 0.464] as const;
    if (isSpell(motion) || skillOf(motion) >= 0) return a.actor.spellView ?? a.frame;
    if (motion === 'Attack' || motion === 'Spar') return a.actor.strikeView ?? a.frame;
  }
  return a.frame;
}
function frame(canyon: CanyonStage) {
  const a = EXHIBITS[shown.index];
  const direction = 'building' in a && a.building === 'cc' ? 1 : -Math.sign(a.x);
  const aim = canyon.aim();
  const x = aim?.x ?? (shown.siege ? a.x + 6 * direction : a.x);
  const z = aim?.z ?? a.z;
  orbitAt(x, z, shown.siege ? 4.2 : framing(canyon.motion)[1]);
}
function setPose(canyon: CanyonStage) {
  const a = EXHIBITS[shown.index];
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

function stage(fight: boolean) {
  const current = EXHIBITS[shown.index];
  const siege =
    fight &&
    'building' in current &&
    (current.building === 'catapult' ||
      (current.building === 'dock' && current.level === 3) ||
      current.building === 'tower' ||
      (current.building === 'cc' && current.level === 3));
  const duel = EXHIBITS.findIndex((a) => 'overview' in a && a.overview === 'duel');
  return { site: siege ? shown.index : undefined, index: fight && !siege && duel >= 0 ? duel : shown.index };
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

function playback(page: LabFrame<Exhibit>, canyon: CanyonStage, restart: (fight: boolean) => void) {
  const speed = (s: number) => page.speed(s);
  const compare = compareBar(page.states, canyon);
  const actor = motionBar(page.moves, canyon, speed);
  const capture = button(page.states, '切换归属', () => own(canyon));
  capture.title = '按 C';
  const fight = button(page.states, '实战演示', () => restart(true));
  fight.className = 'lab-canyon';
  function sync() {
    const a = EXHIBITS[shown.index];
    actor.show('actor' in a);
    compare.sync();
    fight.hidden = canyon.group.visible;
    capture.hidden = !('landmark' in a || 'site' in a);
    speed(canyon.group.visible ? canyon.rate : SESSION.speed);
  }
  return { sync, tick: actor.tick, compare };
}
function own(canyon: CanyonStage): void {
  if (canyon.group.visible) canyon.toggle();
  else toggleLabSite(EXHIBITS[shown.index]);
}

let heard = 0;
/** The lord's cast sounds as in a match; dragging the slider stays silent. */
function sound(canyon: CanyonStage) {
  if (!isSpell(canyon.motion)) return;
  const age = canyon.fraction * CAST_TIME[canyon.motion];
  const clip = canyon.rate ? soundDue(canyon.motion, age < heard ? 0 : heard, age) : undefined;
  heard = age;
  if (clip) Snd.playCue(`lord:${clip}`, LORD_CUES[clip]);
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
    ['Cast2', ''],
    ['Cast3', ''],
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
      const a = EXHIBITS[shown.index];
      const key = choices[i][0];
      const blocked = 'actor' in a && a.actor.pacific && (key === 'Attack' || key === 'Spar');
      b.textContent = caption(a, choices[i]);
      b.hidden = !on || !!blocked || !fits(key, 'model' in a ? a.model : '');
      b.setAttribute('aria-pressed', String(choices[i][0] === canyon.motion));
    });
  }
  function tick(dt: number) {
    canyon.step(dt);
    if (canyon.group.visible) sound(canyon);
    if (slider.hidden) return;
    slider.valueAsNumber = Math.round(canyon.fraction * 1000);
    if (canyon.motion === 'Walk') frame(canyon);
  }
  return { show, tick };
}

export function labControls(reset: Reset, engage: Engage, canyon: CanyonStage): (dt: number) => void {
  const page = new LabFrame<Exhibit>(SHELVES, {
    look: () => frame(canyon),
    again: () => void restart(false),
    choose: (a) => choose(EXHIBITS.indexOf(a)),
    pace(s) {
      if (canyon.group.visible) canyon.rate = s;
      else SESSION.speed = s;
    },
    key(e) {
      if (e.code === 'KeyC') own(canyon);
      else if (e.code !== 'KeyV' || !canyon.group.visible) return false;
      else if (!e.repeat) tools.compare.toggle();
      return true;
    },
  });
  let busy = false;
  let inZone = inCanyon(initialExhibit);
  const tools = playback(page, canyon, (fight) => void restart(fight));
  function focus() {
    if ((shown.siege || inZone !== inCanyon(shown.index)) && !busy) return void restart(false);
    canyon.focus(EXHIBITS[shown.index]);
    tools.sync();
    setPose(canyon);
  }
  function choose(i: number) {
    shown.index = i;
    page.show(EXHIBITS[i]);
    focus();
  }
  async function restart(fight: boolean) {
    if (busy) return;
    busy = true;
    try {
      const { site, index } = stage(fight);
      inZone = inCanyon(index);
      page.root.inert = true;
      await reset(site, inZone);
      canyon.reset();
      shown.siege = site !== undefined;
      choose(index);
      if (shown.siege) {
        Object.assign(orbit, { r: 20, yaw: -0.22, pitch: 0.27 });
        frame(canyon);
      }
      if (fight) engage(site);
      if (!canyon.group.visible) page.speed(fight ? 1 : 0);
    } finally {
      busy = false;
      page.root.inert = false;
    }
  }
  const first = EXHIBITS[initialExhibit];
  if (auraPreview) canyon.motion = 'Aura';
  else if ('actor' in first && first.actor.opening) canyon.motion = first.actor.opening;
  choose(initialExhibit);
  return tools.tick;
}
