// The lab page 苍穹机械神庭: the whole faction in five zones, and every machine by itself on the stage.
import sfxSkyUrl from '../../assets/sfx/sfx-sky.mp3?url';
import { SFX_SKY } from '../../assets/sfx/sfx-sky.ts';
import { Snd } from '../../audio/sound.ts';
import '../model-lab.css';
import { interceptKeys } from '@wc3dev/input';
import { hideInstance, showInstances } from '@wc3dev/render';
import { Group, InstancedMesh } from 'three/webgpu';
import { startGame } from '../../app/session.ts';
import { compileShaders, drawOnly } from '../../app/shader-stage.ts';
import { BLD } from '../../buildings/buildings.ts';
import { LAB_PAGES } from '../../data/lab-pages.ts';
import { isForm } from '../../data/sky-boss.ts';
import { inZone, SKY, type SkyId, type SkyZone, SUPPLY, type Supply, ZONES } from '../../data/sky-lab.ts';
import { isUnit, UNIT, UNIT_IDS } from '../../data/sky-units.ts';
import { isTower } from '../../data/sky-war.ts';
import { scorchReset } from '../../fire/scorch-view.ts';
import { SESSION } from '../../hud/state.ts';
import { CAM } from '../../render/camera.ts';
import { scene } from '../../render/render.ts';
import { command } from '../../sim/commands.ts';
import { loadSky } from '../../sky/files.ts';
import { ForgeView } from '../../sky/forge-view.ts';
import { YARD } from '../../sky/yard.ts';
import { standing } from '../../trees/tree-fall.ts';
import { GUEST_VIEW } from '../../units/guest-view.ts';
import { nightSnap } from '../../weather/night-view.ts';
import { siteMap, siteUpdate } from '../../world/site.ts';
import { button } from '../lab-compare.ts';
import { orbit, orbitAt, orbitSurface, pageLinks } from '../lab-orbit.ts';
import { toggleLabNight } from '../model-lab-fixture.ts';
import { DrillBar } from './drill-bar.ts';
import { emptyPlain, FIELD_MAP, onPlain, PLINTH } from './field-fixture.ts';
import { Park } from './park.ts';
import { RANGE_AIMS, Range, type RangeAim } from './range-fixture.ts';
import { Tally } from './tally.ts';

type Tab = 'all' | SkyZone;
const TABS: Record<Tab, string> = { all: '全景', ...ZONES };
/** Camera of each tab's row: x, z, height looked at, distance, pitch. */
const ROWS: Record<Tab, readonly [number, number, number, number, number]> = {
  all: [0, -36, 6, 92, 0.42],
  hall: [0, -64, 7, 62, 0.3],
  power: [0, -34, 3, 46, 0.5],
  tower: [0, -16, 2, 46, 0.52],
  unit: [0, -9, 2.5, 44, 0.36],
  boss: [0, -46, 6.5, 32, 0.16],
};

/** The tabs that can go to war: what the button says, and the camera: x, z, height, distance, turn, pitch. */
const BATTLES: Partial<Record<Tab, { name: string; view: readonly [number, number, number, number, number, number] }>> =
  {
    all: { name: '全阵营总攻', view: [0, 4, 3, 66, 0.2, 0.52] },
    unit: { name: '全员实战', view: [0, -2, 2.5, 55, 0, 0.5] },
    boss: { name: '完整首领战', view: [PLINTH.x + 9, PLINTH.z, 3, 52, 0.35, 0.5] },
  };

class SkyLab {
  private readonly drills = new DrillBar(() => this.again());
  /** The company in its row, or in the field; the boss likewise. */
  private battle = false;
  private readonly root = document.createElement('section');
  private readonly shelf = document.createElement('div');
  private readonly aims = document.createElement('div');
  private readonly range = new Range();
  private readonly tally: Tally;
  private readonly war: ForgeView;
  private aim: RangeAim = 'one';
  private readonly tabs = new Map<Tab, HTMLButtonElement>();
  private readonly supplies = new Map<Supply, HTMLButtonElement>();
  private readonly playing: HTMLButtonElement;
  private readonly half: HTMLButtonElement;
  private readonly count = document.createElement('span');
  private readonly at = { x: 0, z: 0, rise: 3 };
  private readonly park: Park;
  private tab: Tab = 'all';
  private one: SkyId | '' = '';
  private supply: Supply = 'on';
  private rate = 1;

  constructor(park: Park, war: ForgeView) {
    this.park = park;
    this.war = war;
    const { root } = this;
    root.id = 'model-lab';
    document.body.append(root);
    this.tally = new Tally(root);
    orbitSurface(root, () => this.look());
    const nav = document.createElement('nav');
    const tools = document.createElement('footer');
    root.append(nav, tools);
    for (const [key, name] of Object.entries(TABS) as [Tab, string][])
      this.tabs.set(
        key,
        button(nav, name, () => this.open(key)),
      );
    pageLinks(nav);
    const bar = document.createElement('div');
    tools.append(this.shelf, this.drills.root, this.aims, bar);
    for (const [key, name] of Object.entries(RANGE_AIMS) as [RangeAim, string][])
      button(this.aims, name, () => this.shoot(key)).dataset.aim = key;
    this.playing = button(bar, '暂停', () => this.speed(this.rate ? 0 : 1));
    this.half = button(bar, '半速', () => this.speed(this.rate === 0.5 ? 1 : 0.5));
    button(bar, '昼夜', () => {
      toggleLabNight();
      nightSnap();
    });
    for (const [key, { name }] of Object.entries(SUPPLY) as [Supply, { name: string }][])
      this.supplies.set(
        key,
        button(bar, name, () => this.feed(key)),
      );
    this.toggle(bar, '已占领', false, (on) => {
      this.park.held = on;
    });
    button(bar, '启动', () => {
      // doors open, the vault unlocks, the shrine wakes
      for (const w of YARD.works) w.act = 0;
      this.range.rouse();
    }).title = '宝库解锁、神庭唤醒';
    this.toggle(bar, '声音', Snd.on, () => Snd.toggle());
    this.toggle(bar, '特效', true, (on) => {
      this.war.effects = on;
    });
    this.toggle(bar, '统计', true, (on) => {
      this.tally.on = on;
    });
    this.toggle(bar, '射程', false, (on) => {
      this.tally.reach = on;
    });
    button(bar, '重置', () => this.again());
    this.count.title = '当前显示的模型的三角面，不含场景、阴影和特效';
    bar.append(this.count);
    interceptKeys((e) => this.key(e.code));
    this.feed('on');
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
  private feed(supply: Supply): void {
    this.supply = YARD.supply = supply;
    for (const [k, b] of this.supplies) b.setAttribute('aria-pressed', String(k === supply));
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
  private camera(x: number, z: number, rise: number, r: number, yaw: number, pitch: number): void {
    Object.assign(this.at, { x, z, rise });
    Object.assign(orbit, { r, yaw, pitch });
    this.look();
  }
  open(tab: Tab): void {
    this.tab = tab;
    for (const [k, b] of this.tabs) b.setAttribute('aria-pressed', String(k === tab));
    this.shelf.replaceChildren();
    this.battle = false;
    const turn = (name: string, battle: boolean): HTMLButtonElement =>
      button(this.shelf, name, () => {
        this.battle = battle;
        this.row();
      });
    turn(tab === 'all' ? '陈列' : '整区', false);
    const fight = BATTLES[tab];
    if (fight) turn(fight.name, true).dataset.id = 'battle';
    if (tab !== 'all')
      for (const id of inZone(tab)) button(this.shelf, SKY[id].name, () => this.solo(id)).dataset.id = id;
    this.row();
  }
  /** The one tower on the stage against `aim`. */
  private shoot(aim: RangeAim): void {
    this.aim = aim;
    this.again();
  }
  /** The round from its beginning, the field empty. */
  private again(): void {
    // settled first: the drill may not exist for this one
    const aimed = this.drills.offer(this.one);
    this.park.running('');
    if (this.one && isTower(this.one)) this.range.solo(this.one, this.aim);
    else if (this.one && isUnit(this.one)) this.range.drill(this.one, this.drills.drill, this.aim);
    else if (!this.one && this.tab === 'tower') this.range.line();
    else if (!this.one && this.tab === 'unit') this.range.company(this.battle);
    else if (!this.one && this.tab === 'boss') this.range.bosses(this.battle);
    else this.atWork();
    this.aims.hidden = !aimed && !(this.one && isTower(this.one));
    for (const b of this.aims.children)
      b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.aim === this.aim));
  }
  /** Halls and plants at work, and whoever keeps them company. */
  private atWork(): void {
    const at: readonly [number, number, number] = [PLINTH.x, PLINTH.z, Math.PI / 2];
    this.war.dome.reset(...this.domeAt());
    if (this.tab === 'all' && !this.one && this.battle) {
      this.range.war(this.park.running('all'), this.supply);
      YARD.dome = this.war.dome;
      return;
    }
    this.range.yard(this.park.running(this.tab === 'all' ? 'all' : this.tab, this.one), this.supply, at);
    YARD.dome = this.war.dome;
    if (this.tab === 'all' && !this.one) this.range.muster();
    if (this.one === 'B03') this.range.sleeper();
  }
  private domeAt(): [number, number] {
    const { x, z } = this.park.machine('P06').root.position;
    return [x, z];
  }
  private row(): void {
    this.one = '';
    this.park.row(this.tab, this.battle && this.tab === 'all');
    this.again();
    const [x, z, rise, r, pitch] = ROWS[this.tab];
    const war = this.battle && BATTLES[this.tab];
    // the fight needs more room than the row
    if (war) this.camera(...war.view);
    else this.camera(x, z, rise, r, 0, pitch);
    this.mark();
  }
  solo(id: SkyId): void {
    this.one = id;
    this.park.solo(id);
    this.again();
    const { top } = SKY[id];
    if (isTower(id)) this.camera(PLINTH.x + 7, PLINTH.z, 2, 21, 0.35, 0.34);
    else if (isForm(id)) this.camera(PLINTH.x + 7, PLINTH.z, id === 'J3' ? 9 : 5, id === 'J3' ? 56 : 42, 0.5, 0.36);
    else if (id === 'B03') this.camera(PLINTH.x + 7, PLINTH.z, 8, 46, 0.75, 0.3);
    else if (isUnit(id)) this.camera(PLINTH.x + 4, PLINTH.z, UNIT[id].high * 0.7, 9 + UNIT[id].body * 6, 0.45, 0.32);
    else if (id === 'P05') this.camera(PLINTH.x + 2, PLINTH.z + 5, 2, 34, 1.1, 0.42);
    else this.camera(PLINTH.x, PLINTH.z, top * 0.45, top * 1.5 + (id === 'P06' ? 14 : 6), 1.05, 0.3);
    this.mark();
  }
  private mark(): void {
    const now = this.one || (this.battle && this.tab in BATTLES ? 'battle' : '');
    for (const b of this.shelf.children)
      b.setAttribute('aria-pressed', String(((b as HTMLElement).dataset.id ?? '') === now));
    this.count.textContent = `${Math.round(this.park.triangles()).toLocaleString('zh-CN')} 面`;
  }
  step(dt: number): void {
    this.park.frame(dt * this.rate, this.supply);
    this.tally.draw();
  }
}

export async function openSky(): Promise<(dt: number) => void> {
  await Promise.all([startGame(1, FIELD_MAP), loadSky()]);
  command({ t: 'deputy', on: false });
  document.title = LAB_PAGES.sky;
  void Snd.addAtlas(sfxSkyUrl, SFX_SKY);
  for (const t of standing.values()) if (onPlain(t.x, t.z)) for (const cell of t.cells) hideInstance(cell, t.id);
  emptyPlain();
  // no needles where the trees stood
  siteMap();
  siteUpdate(BLD);
  scorchReset();
  const war = new ForgeView();
  war.crew.prepare([...UNIT_IDS, 'U03', 'J2', 'J3']);
  const park = new Park(war.crew);
  const all = new Group().add(park.group, war.group);
  scene.add(all);
  // every pool shows one piece while the shaders are built
  const pools: InstancedMesh[] = [];
  war.group.traverse((o) => {
    if (o instanceof InstancedMesh) pools.push(o);
  });
  for (const o of pools) showInstances(o, 1);
  await compileShaders(drawOnly(all), () => new Promise<void>((done) => requestAnimationFrame(() => done())));
  for (const o of pools) showInstances(o, 0);
  const lab = new SkyLab(park, war);
  const before = GUEST_VIEW.frame;
  GUEST_VIEW.frame = (gdt, a) => {
    before(gdt, a);
    war.frame(gdt, a);
  };
  const asked = decodeURIComponent(location.hash.slice(1));
  const id = (Object.keys(SKY) as SkyId[]).find((k) => SKY[k].name === asked);
  lab.open(id ? SKY[id].zone : ((Object.keys(TABS) as Tab[]).find((k) => TABS[k] === asked) ?? 'all'));
  if (id) lab.solo(id);
  return (dt) => lab.step(dt);
}
