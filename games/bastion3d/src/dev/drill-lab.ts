// The lab pages that play casts in a running match: one actor on open ground, fresh targets for each round, the camera
// on an orbit round it. Blows, camera shake and the short hold of the picture are the match's own.
import './model-lab.css';
import { interceptKeys } from '@wc3dev/input';
import { hideInstance } from '@wc3dev/render';
import { startGame } from '../app/session.ts';
import { DUTY } from '../data/duty.ts';
import { LAB_PAGES } from '../data/lab-pages.ts';
import { HOST, HOST_WEAPONS } from '../data/legion.ts';
import { DEFAULT_MAP } from '../data/map.ts';
import { RISE } from '../data/rise.ts';
import { SESSION } from '../hud/state.ts';
import { hostAsset } from '../legion/assets.ts';
import { relicIds } from '../legion/birth.ts';
import { CAM } from '../render/camera.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { standing } from '../trees/tree-fall.ts';
import { nightSnap } from '../weather/night-view.ts';
import { type Drill, emptyField, SPOT } from './drill-fixture.ts';
import { dutyDrills } from './duty-drill-fixture.ts';
import { heroDrills } from './hero-drill-fixture.ts';
import { button } from './lab-compare.ts';
import { orbit, orbitAt, orbitSurface, pageLinks } from './lab-orbit.ts';
import { legionDrills } from './legion-drill-fixture.ts';
import { toggleLabNight } from './model-lab-fixture.ts';
import { templeDrills } from './temple-drill-fixture.ts';

const CLEAR = 24;

async function arena(): Promise<void> {
  await startGame(1, {
    ...DEFAULT_MAP,
    seed: 21,
    size: 'small',
    water: 'sea',
    relief: 'flat',
    trees: 'sparse',
    fog: 'off',
  });
  command({ t: 'deputy', on: false });
  emptyField();
  for (const t of standing.values())
    if (Math.hypot(t.x - SPOT.x, t.z - SPOT.z) < CLEAR) for (const cell of t.cells) hideInstance(cell, t.id);
}

/** Waits for the models: a match fetches each one only when it first shows. */
async function legionModels(): Promise<void> {
  const files = HOST.flatMap((u) => [u.id, u.site, HOST_WEAPONS[u.id] ?? u.id]);
  files.push(...relicIds, ...Object.keys(RISE).map((id) => `${id}R`));
  for (const [id, { gear }] of Object.entries(DUTY)) files.push(id, ...gear.map((g) => g.id));
  while (files.some((id) => !hostAsset(id))) await new Promise((done) => setTimeout(done, 50));
}

class DrillLab {
  private readonly root = document.createElement('section');
  private readonly casts = document.createElement('div');
  private readonly names: HTMLButtonElement[];
  private readonly playing: HTMLButtonElement;
  private readonly half: HTMLButtonElement;
  private readonly drills: readonly Drill[];
  private actor: Drill;
  private move = 0;
  /** Where a close camera looks. */
  private readonly at = { ...SPOT };
  private until = 0;
  private rate = 1;
  private busy = false;

  constructor(drills: readonly Drill[]) {
    this.drills = drills;
    this.actor = drills[0];
    const { root } = this;
    root.id = 'model-lab';
    document.body.append(root);
    orbitSurface(root, () => this.frame());
    const nav = document.createElement('nav');
    const tools = document.createElement('footer');
    root.append(nav, tools);
    this.names = drills.map((d) => button(nav, d.name, () => void this.enter(d)));
    pageLinks(nav);
    tools.append(this.casts);
    this.playing = button(tools, '暂停', () => this.speed(this.rate ? 0 : 1));
    this.half = button(tools, '半速', () => this.speed(this.rate === 0.5 ? 1 : 0.5));
    button(tools, '昼夜', () => {
      toggleLabNight();
      nightSnap();
    });
    interceptKeys((e) => this.key(e.code));
  }

  private key(code: string): boolean {
    const by = code === 'ArrowLeft' ? -1 : code === 'ArrowRight' ? 1 : 0;
    const { drills } = this;
    if (by) void this.enter(drills[(drills.indexOf(this.actor) + by + drills.length) % drills.length]);
    else if (code === 'Space') this.playing.click();
    else if (code === 'KeyH') this.root.classList.toggle('clean');
    else return false;
    return true;
  }

  private frame(): void {
    const { at } = this;
    const near = this.actor.moves[this.move]?.near;
    if (near) orbitAt(at.x, at.z, near * 0.18);
    else if (this.actor.focus) orbitAt(at.x, at.z, this.actor.view[1]);
    else orbitAt(SPOT.x + this.actor.view[4], SPOT.z, this.actor.view[1]);
  }

  /** Keeps a close camera on its actor, smoothly: he moves in steps of the match, not of the picture. */
  private follow(dt: number): void {
    const { at, actor } = this;
    const who = actor.focus?.() ?? (actor.moves[this.move].near ? G.hero : undefined);
    if (!who) return;
    const k = 1 - Math.exp(-dt * 8);
    at.x += (who.x - at.x) * k;
    at.z += (who.z - at.z) * k;
    this.frame();
  }

  private speed(s: number): void {
    this.rate = SESSION.speed = s;
    this.playing.textContent = s ? '暂停' : '播放';
    this.half.setAttribute('aria-pressed', String(s === 0.5));
  }

  private cast(k: number): void {
    const { near } = this.actor.moves[k];
    if (near !== this.actor.moves[this.move]?.near) orbit.r = near ?? this.actor.view[0];
    this.move = k;
    Object.assign(this.at, SPOT);
    this.frame();
    this.until = G.time + this.actor.moves[k].seconds;
    this.actor.play(k);
    for (const [i, b] of [...this.casts.children].entries()) b.setAttribute('aria-pressed', String(i === k));
  }

  async enter(next: Drill): Promise<void> {
    if (this.busy) return;
    this.busy = this.root.inert = true;
    try {
      this.actor = next;
      const { night } = G;
      await arena();
      if (night) toggleLabNight();
      nightSnap();
      next.enter();
      this.move = 0;
      this.show(next);
      this.speed(this.rate);
      this.cast(0);
    } finally {
      this.busy = this.root.inert = false;
    }
  }

  private show({ moves, view }: Drill): void {
    for (const [i, b] of this.names.entries()) b.setAttribute('aria-pressed', String(this.drills[i] === this.actor));
    this.casts.replaceChildren();
    for (const [k, m] of moves.entries())
      button(this.casts, m.name, () => {
        if (!this.rate) this.speed(1);
        this.cast(k);
      });
    const [r, , yaw, pitch] = view;
    Object.assign(orbit, { r, yaw, pitch });
    this.frame();
    // the shadows follow the battle camera, not the orbit
    CAM.tx = SPOT.x;
    CAM.tz = SPOT.z;
    CAM.dist = CAM.tdist = r;
  }

  step(dt: number): void {
    if (this.busy) return;
    this.follow(dt);
    if (G.time >= this.until) this.cast(this.move);
    else this.actor.step?.();
  }
}

export async function openDrill(page: 'heroes' | 'legion'): Promise<(dt: number) => void> {
  if (page === 'legion') await legionModels();
  const drills = page === 'heroes' ? heroDrills() : [...dutyDrills(), ...templeDrills(), ...legionDrills()];
  document.title = LAB_PAGES[page];
  const lab = new DrillLab(drills);
  const asked = decodeURIComponent(location.hash.slice(1));
  await lab.enter(drills.find((d) => d.name === asked) ?? drills[0]);
  return (dt) => lab.step(dt);
}
