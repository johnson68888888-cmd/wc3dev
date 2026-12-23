// The lab page 五大灾厄: each calamity by itself, its every move against a choice of targets, and the whole fight.
import '../model-lab.css';
import { interceptKeys } from '@wc3dev/input';
import { hideInstance, showInstances } from '@wc3dev/render';
import { InstancedMesh } from 'three/webgpu';
import { startGame } from '../../app/session.ts';
import { compileShaders, drawOnly } from '../../app/shader-stage.ts';
import sfxUrl from '../../assets/sfx/sfx-calamity.mp3?url';
import { SFX_CALAMITY } from '../../assets/sfx/sfx-calamity.ts';
import { Snd } from '../../audio/sound.ts';
import { BLD } from '../../buildings/buildings.ts';
import { HUNTERS } from '../../calamity/calamity.ts';
import { loadCalamities } from '../../calamity/files.ts';
import { CalamityView } from '../../calamity/view.ts';
import type { CalamityId, Nature } from '../../data/calamity.ts';
import { CRIMSON_NATURE } from '../../data/calamity-crimson.ts';
import { FALLEN_NATURE } from '../../data/calamity-eclipse.ts';
import { EMPEROR_NATURE } from '../../data/calamity-emperor.ts';
import { MATRIARCH_NATURE } from '../../data/calamity-matriarch.ts';
import { GOD_NATURE } from '../../data/calamity-sun.ts';
import { PALE_NATURE } from '../../data/calamity-widow.ts';
import { LAB_PAGES } from '../../data/lab-pages.ts';
import { scorchReset } from '../../fire/scorch-view.ts';
import { SESSION } from '../../hud/state.ts';
import { CAM } from '../../render/camera.ts';
import { scene } from '../../render/render.ts';
import { command } from '../../sim/commands.ts';
import { standing } from '../../trees/tree-fall.ts';
import { GUEST_VIEW } from '../../units/guest-view.ts';
import { nightSnap } from '../../weather/night-view.ts';
import { siteMap, siteUpdate } from '../../world/site.ts';
import { button } from '../lab-compare.ts';
import { orbit, orbitAt, orbitSurface, pageLinks } from '../lab-orbit.ts';
import { toggleLabNight } from '../model-lab-fixture.ts';
import { emptyPlain, FIELD_MAP, onPlain } from '../sky/field-fixture.ts';
import { DEN, Proving, QUARRY, QUIET, type TargetKey } from './arena-fixture.ts';
import { Ledger } from './ledger.ts';

const NATURES: Readonly<Record<CalamityId, Nature>> = {
  M33: MATRIARCH_NATURE,
  K24: EMPEROR_NATURE,
  N01: FALLEN_NATURE,
  N02: GOD_NATURE,
  V12: PALE_NATURE,
  V13: CRIMSON_NATURE,
};
const PLAIN: Readonly<Record<string, string>> = {
  birth: '培育出场',
  free: '自由作战',
  idle: '待机',
  alert: '警戒',
  walk: '移动',
  turn: '转身',
};
const LATER: Readonly<Record<string, string>> = { hurt: '受击', broken: '打断', death: '死亡' };
/** Moves struck close to the body: metres ahead the camera looks. */
const CLOSE: Readonly<Record<string, number>> = {
  Bite: 5,
  Sweep: 5,
  Frenzy: 5,
  Decree: 4,
  Rake: 5,
  Knell: 6,
  Cleave: 7,
};
/** Calamities that have a second form to wake into. */
const WAKES: readonly CalamityId[] = ['N01', 'V12'];
const WOKEN: Partial<Record<CalamityId, CalamityId>> = { N01: 'N02', V12: 'V13' };

/** How high the camera looks at each, and how it sees it come out of its nest. */
const NIGHTFALL = { ahead: 16, rise: 19, r: 78, yaw: 0.8, pitch: 0.12 } as const;
const DESCENT = { ahead: -2, rise: 9, r: 58, yaw: 0.5, pitch: 0.2 } as const;
const STAGE = {
  M33: { rise: 6, near: 40, birth: { ahead: 22, rise: 6, r: 45, yaw: 1.1, pitch: 0.24 } },
  K24: { rise: 5.5, near: 31, birth: { ahead: 11, rise: 7, r: 50, yaw: 1, pitch: 0.19 } },
  N01: { rise: 8.5, near: 46, birth: NIGHTFALL },
  N02: { rise: 12, near: 62, birth: NIGHTFALL },
  V12: { rise: 9.5, near: 48, birth: DESCENT },
  V13: { rise: 11.5, near: 60, birth: DESCENT },
} as const satisfies Record<CalamityId, object>;
class CalamityLab {
  private readonly root = document.createElement('section');
  private readonly moves = document.createElement('div');
  private readonly aims = document.createElement('div');
  private readonly nest = document.createElement('div');
  private readonly proving = new Proving();
  private readonly ledger: Ledger;
  private readonly view: CalamityView;
  private readonly at = { x: 0, z: 0, rise: 3 };
  private readonly playing: HTMLButtonElement;
  private readonly half: HTMLButtonElement;
  private readonly nav = document.createElement('nav');
  private readonly count = document.createElement('span');
  private id: CalamityId = 'M33';
  private drill = 'free';
  private target: TargetKey = 'army';
  private rate = 1;

  constructor(view: CalamityView) {
    this.view = view;
    const { root } = this;
    root.id = 'model-lab';
    document.body.append(root);
    this.ledger = new Ledger(root);
    orbitSurface(root, () => this.look());
    const tools = document.createElement('footer');
    root.append(this.nav, tools);
    for (const [id, { name }] of Object.entries(NATURES) as [CalamityId, Nature][])
      button(this.nav, name, () => this.pick(id)).dataset.key = id;
    pageLinks(this.nav);
    const bar = document.createElement('div');
    tools.append(this.moves, this.aims, this.nest, bar);
    button(this.nest, '重新培育', () => this.again());
    button(this.nest, '堵住或让开出口', () => this.proving.bar());
    button(this.nest, '取消培育', () => this.proving.callOffBirth());
    for (const [key, name] of Object.entries(QUARRY) as [TargetKey, string][])
      button(this.aims, name, () => {
        this.target = key;
        this.again();
      }).dataset.key = key;
    this.playing = button(bar, '暂停', () => this.speed(this.rate ? 0 : 1));
    this.half = button(bar, '半速', () => this.speed(this.rate === 0.5 ? 1 : 0.5));
    button(bar, '昼夜', () => {
      toggleLabNight();
      nightSnap();
    });
    this.toggle(bar, '特效', true, (on) => {
      this.view.effects = on;
    });
    this.toggle(bar, '声音', Snd.on, () => Snd.toggle());
    this.toggle(bar, '调试', false, (on) => {
      this.ledger.reach = on;
    });
    button(bar, '重置', () => this.again());
    bar.append(this.count);
    interceptKeys((e) => this.key(e.code));
  }
  /** Another calamity: its own row of moves, from the free fight on. */
  pick(id: CalamityId): void {
    this.id = id;
    this.moves.replaceChildren();
    for (const [key, name] of Object.entries(PLAIN)) this.move(key, name);
    for (const [key, { name, note }] of Object.entries(NATURES[id].moves)) this.move(key, name, note);
    if (WAKES.includes(id)) this.move('awaken', '觉醒', '生命过半时自行觉醒；这里直接演示变身');
    for (const [key, name] of Object.entries(LATER)) this.move(key, name);
    for (const b of this.nav.children)
      if (b instanceof HTMLButtonElement) b.setAttribute('aria-pressed', String(b.dataset.key === id));
    this.count.textContent = `${Math.round(this.view.bodies[id].triangles).toLocaleString('zh-CN')} 面`;
    this.open('free');
  }
  private move(key: string, name: string, note = ''): void {
    const b = button(this.moves, name, () => this.open(key));
    b.dataset.key = key;
    b.title = note;
  }
  private toggle(bar: HTMLElement, name: string, first: boolean, set: (on: boolean) => void): void {
    let on = first;
    const b = button(bar, name, () => {
      on = !on;
      b.setAttribute('aria-pressed', String(on));
      set(on);
    });
    b.setAttribute('aria-pressed', String(on));
  }
  private key(code: string): boolean {
    if (code === 'Space') this.playing.click();
    else if (code === 'KeyH') this.root.classList.toggle('clean');
    else return false;
    return true;
  }
  private speed(s: number): void {
    this.rate = SESSION.speed = s;
    this.playing.textContent = s ? '暂停' : '播放';
    this.half.setAttribute('aria-pressed', String(s === 0.5));
  }
  private look(): void {
    const { at } = this;
    orbitAt(at.x, at.z, at.rise);
    CAM.tx = at.x;
    CAM.tz = at.z;
    CAM.dist = CAM.tdist = Math.min(60, orbit.r);
  }
  private open(drill: string): void {
    const quiet = QUIET.includes(drill);
    // a drill by itself is for one crowd, the free fight for an army
    if (drill === 'free') this.target = 'army';
    else if (this.target === 'army') this.target = 'pack';
    this.drill = drill;
    this.again();
    this.frame(drill, quiet);
    this.look();
  }
  /** Metres from what it does in a drill. */
  private far(drill: string): number {
    if (drill === 'free' || drill === 'Burrow') return 56;
    if (['N02', 'V13'].includes(this.id) || drill === 'Banquet') return 52;
    return this.id === 'V12' ? 44 : 38;
  }
  /** Where the camera looks from for a drill. */
  private frame(drill: string, quiet: boolean): void {
    // he outgrows the picture as he wakes
    const { rise, near, birth } = STAGE[(drill === 'awaken' && WOKEN[this.id]) || this.id];
    if (drill === 'birth') {
      Object.assign(this.at, { x: DEN.x + birth.ahead, z: DEN.z, rise: birth.rise });
      Object.assign(orbit, { r: birth.r, yaw: birth.yaw, pitch: birth.pitch });
      return;
    }
    Object.assign(this.at, { x: DEN.x + (quiet ? 1 : (CLOSE[drill] ?? 11)), z: DEN.z, rise });
    Object.assign(orbit, quiet ? { r: near, pitch: 0.26 } : { r: this.far(drill), pitch: 0.5 }, { yaw: 0.45 });
  }
  private again(): void {
    this.proving.start(this.drill, this.target, this.id);
    const born = this.drill === 'birth';
    this.aims.hidden = born || QUIET.includes(this.drill);
    this.nest.hidden = !born;
    for (const [row, on] of [
      [this.moves, this.drill],
      [this.aims, this.target],
    ] as const)
      for (const b of row.children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.key === on));
  }
  step(): void {
    const [m] = HUNTERS;
    // it covers a lot of ground: the camera goes with it, slowly
    if (m && !m.buried && (m.drill === 'free' || this.drill === 'walk')) {
      const ahead = this.drill === 'walk' ? 1 : 8;
      this.at.x += (m.x + Math.sin(m.yaw) * ahead - this.at.x) * 0.02;
      this.at.z += (m.z + Math.cos(m.yaw) * ahead - this.at.z) * 0.02;
      this.look();
    }
    this.ledger.draw();
  }
}

export async function openCalamity(): Promise<(dt: number) => void> {
  await Promise.all([startGame(1, FIELD_MAP), loadCalamities()]);
  command({ t: 'deputy', on: false });
  document.title = LAB_PAGES.calamity;
  for (const t of standing.values()) if (onPlain(t.x, t.z)) for (const cell of t.cells) hideInstance(cell, t.id);
  emptyPlain();
  void Snd.addAtlas(sfxUrl, SFX_CALAMITY);
  siteMap();
  siteUpdate(BLD);
  scorchReset();
  const view = new CalamityView();
  scene.add(view.group);
  // every pool shows one piece while the shaders are built
  const pools: InstancedMesh[] = [];
  view.group.traverse((o) => {
    o.visible = true;
    if (o instanceof InstancedMesh) pools.push(o);
  });
  for (const o of pools) showInstances(o, 1);
  await compileShaders(drawOnly(view.group), () => new Promise<void>((done) => requestAnimationFrame(() => done())));
  for (const o of pools) showInstances(o, 0);
  const lab = new CalamityLab(view);
  const before = GUEST_VIEW.frame;
  GUEST_VIEW.frame = (gdt, a) => {
    before(gdt, a);
    view.frame(gdt, a);
  };
  lab.pick('M33');
  return () => lab.step();
}
