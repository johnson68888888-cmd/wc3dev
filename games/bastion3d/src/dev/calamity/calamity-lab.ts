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
import { loadCalamities } from '../../calamity/files.ts';
import { HUNTERS, type MatriarchDrill } from '../../calamity/matriarch.ts';
import { CalamityView } from '../../calamity/view.ts';
import { MATRIARCH, MATRIARCH_MOVES, type MatriarchMove } from '../../data/calamity-matriarch.ts';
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
import { DEN, Proving, QUARRY, type TargetKey } from './arena-fixture.ts';
import { Ledger } from './ledger.ts';

const PLAIN: Partial<Record<MatriarchDrill, string>> = {
  birth: '培育出场',
  free: '自由作战',
  idle: '待机',
  alert: '警戒',
  walk: '移动',
  turn: '转身',
};
const LATER: Partial<Record<MatriarchDrill, string>> = { hurt: '受击', broken: '打断', death: '死亡' };
const QUIET: readonly MatriarchDrill[] = ['idle', 'alert', 'walk', 'turn', 'hurt', 'death'];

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
  private drill: MatriarchDrill = 'free';
  private target: TargetKey = 'army';
  private rate = 1;

  constructor(view: CalamityView) {
    this.view = view;
    const { root } = this;
    root.id = 'model-lab';
    document.body.append(root);
    this.ledger = new Ledger(root);
    orbitSurface(root, () => this.look());
    const nav = document.createElement('nav');
    const tools = document.createElement('footer');
    root.append(nav, tools);
    button(nav, MATRIARCH.name, () => this.open('free')).setAttribute('aria-pressed', 'true');
    pageLinks(nav);
    const bar = document.createElement('div');
    tools.append(this.moves, this.aims, this.nest, bar);
    button(this.nest, '重新培育', () => this.again());
    button(this.nest, '堵住或让开出口', () => this.proving.bar());
    button(this.nest, '取消培育', () => this.proving.callOffBirth());
    const named = Object.entries(MATRIARCH_MOVES) as [MatriarchMove, { name: string; note: string }][];
    for (const [key, name] of Object.entries(PLAIN)) this.move(key as MatriarchDrill, name);
    for (const [key, { name, note }] of named) this.move(key, name, note);
    for (const [key, name] of Object.entries(LATER)) this.move(key as MatriarchDrill, name);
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
    const count = document.createElement('span');
    count.textContent = `${Math.round(view.body.triangles).toLocaleString('zh-CN')} 面`;
    bar.append(count);
    interceptKeys((e) => this.key(e.code));
  }
  private move(key: MatriarchDrill, name: string, note = ''): void {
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
  open(drill: MatriarchDrill): void {
    const quiet = QUIET.includes(drill);
    // a drill by itself is for one crowd, the free fight for an army
    if (drill === 'free') this.target = 'army';
    else if (this.target === 'army') this.target = 'pack';
    this.drill = drill;
    this.again();
    const ahead = quiet ? 1 : drill === 'Bite' || drill === 'Sweep' || drill === 'Frenzy' ? 5 : 11;
    Object.assign(this.at, { x: DEN.x + ahead, z: DEN.z, rise: 3 });
    Object.assign(orbit, {
      r: quiet ? 27 : drill === 'free' || drill === 'Burrow' ? 48 : 38,
      yaw: 0.45,
      pitch: quiet ? 0.26 : 0.5,
    });
    if (drill === 'birth') {
      Object.assign(this.at, { x: DEN.x + 10, rise: 4 });
      Object.assign(orbit, { r: 44, yaw: 1.2, pitch: 0.3 });
    }
    this.look();
  }
  private again(): void {
    this.proving.start(this.drill, this.target);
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
    // she covers a lot of ground: the camera goes with her, slowly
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
  lab.open('free');
  return () => lab.step();
}
