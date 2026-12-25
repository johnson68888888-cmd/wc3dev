// Shared catalogue, orbit camera and playback controls. Input is scoped to the preview surface.
import { Snd } from '../audio/sound.ts';
import { CALDERA, CAST_TIME, FLAME_AURA, isSpell, SPELLS } from '../data/caldera.ts';
import { LORD_CUES, soundDue } from '../data/caldera-sound.ts';
import { CANYON_VIEW } from '../data/canyon-lab.ts';
import { type Exhibit, type ModelPage, shelvesOf } from '../data/model-lab.ts';
import { THORNWOOD_VIEW } from '../data/thornwood-lab.ts';
import { SESSION } from '../hud/state.ts';
import type { CanyonStage } from './canyon-stage.ts';
import { button, compareBar } from './lab-compare.ts';
import { LabFrame } from './lab-frame.ts';
import { caption, fits, type Motion, skillOf } from './lab-motions.ts';
import { orbit, orbitAt } from './lab-orbit.ts';
import { askedName } from './lab-visit.ts';
import { toggleLabSite } from './model-lab-fixture.ts';

function framing(a: Exhibit, motion: Motion) {
  if ('actor' in a) {
    if (motion === 'Aura') return [23, 2.9, -0.13, 0.464] as const;
    if (isSpell(motion) || skillOf(motion) >= 0) return a.actor.spellView ?? a.frame;
    if (motion === 'Attack' || motion === 'Spar') return a.actor.strikeView ?? a.frame;
  }
  return a.frame;
}
function aim(a: Exhibit, canyon: CanyonStage) {
  const at = canyon.aim() ?? a;
  orbitAt(at.x, at.z, framing(a, canyon.motion)[1]);
}
function setPose(a: Exhibit, canyon: CanyonStage) {
  const spar = 'actor' in a && canyon.motion === 'Spar';
  const [r, , yaw, pitch] = framing(a, canyon.motion);
  Object.assign(orbit, { r, yaw, pitch });
  if (a === CANYON_VIEW || a === THORNWOOD_VIEW) orbit.r = Math.max(r, 12 + (96 * innerHeight) / innerWidth);
  if (spar) {
    orbit.yaw = (orbit.yaw < 0 ? -1 : 1) * 1.24;
    orbit.r = Math.max(orbit.r * 1.14, a.actor.contact[2] * a.scale * 1.32);
    orbit.pitch = 0.31;
  }
  aim(a, canyon);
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

function motionBar(host: HTMLElement, canyon: CanyonStage, speed: (s: number) => void, now: () => Exhibit) {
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
      const reframe =
        key === 'Spar' || canyon.motion === 'Spar' || framing(now(), key)[0] !== framing(now(), canyon.motion)[0];
      canyon.play(key);
      speed(canyon.rate || 1);
      if (reframe) setPose(now(), canyon);
      else aim(now(), canyon);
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
      const a = now();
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
    if (canyon.motion === 'Walk') aim(now(), canyon);
  }
  return { show, tick };
}

/** One page of models: its frame, what is picked on it and how it plays. */
export class ModelView {
  private readonly page: LabFrame<Exhibit>;
  private readonly canyon: CanyonStage;
  private readonly actor: ReturnType<typeof motionBar>;
  private readonly compare: ReturnType<typeof compareBar>;
  private readonly capture: HTMLButtonElement;
  private now: Exhibit;

  constructor(page: ModelPage, reset: () => Promise<void>, canyon: CanyonStage) {
    this.canyon = canyon;
    const shelves = shelvesOf(page);
    this.now = shelves[0].items[0];
    this.page = new LabFrame<Exhibit>(page, shelves, {
      look: () => aim(this.now, canyon),
      again: () =>
        void reset().then(() => {
          canyon.reset();
          this.choose(this.now);
        }),
      choose: (a) => this.choose(a),
      pace(s) {
        if (canyon.group.visible) canyon.rate = s;
        else SESSION.speed = s;
      },
      key: (e) => {
        if (e.code === 'KeyC') this.own();
        else if (e.code !== 'KeyV' || !canyon.group.visible) return false;
        else if (!e.repeat) this.compare.toggle();
        return true;
      },
    });
    const { states, moves } = this.page;
    this.compare = compareBar(states, canyon);
    this.actor = motionBar(
      moves,
      canyon,
      (s) => this.page.speed(s),
      () => this.now,
    );
    this.capture = button(states, '切换归属', () => this.own());
    this.capture.title = '按 C';
  }
  private own(): void {
    if (this.canyon.group.visible) this.canyon.toggle();
    else toggleLabSite(this.now);
  }
  private choose(a: Exhibit): void {
    this.now = a;
    this.page.show(a);
    this.canyon.focus(a);
    this.actor.show('actor' in a);
    this.compare.sync();
    this.capture.hidden = !('landmark' in a || 'site' in a);
    this.page.speed(1);
    setPose(a, this.canyon);
  }
  /** The exhibit the address names. */
  open(): void {
    const a = this.page.asked();
    if (askedName() === FLAME_AURA.name) this.canyon.motion = 'Aura';
    else if ('actor' in a && a.actor.opening) this.canyon.motion = a.actor.opening;
    this.choose(askedName() === FLAME_AURA.name ? (this.lord() ?? a) : a);
  }
  private lord(): Exhibit | undefined {
    return shelvesOf('canyon')
      .flatMap((s) => s.items)
      .find((a) => 'model' in a && a.model === CALDERA);
  }
  enter(): void {
    this.page.enter();
    this.open();
  }
  leave(): void {
    this.canyon.group.visible = false;
    this.page.leave();
  }
  step(dt: number): void {
    this.actor.tick(dt);
  }
}
