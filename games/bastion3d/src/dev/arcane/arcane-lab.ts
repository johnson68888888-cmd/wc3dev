// The lab page 万象奥庭: the whole court in its zones, every piece by itself, and its fights.
import sfxSkyUrl from '../../assets/sfx/sfx-sky.mp3?url';
import { SFX_SKY } from '../../assets/sfx/sfx-sky.ts';
import { Snd } from '../../audio/sound.ts';
import '../model-lab.css';
import { interceptKeys } from '@wc3dev/input';
import { hideInstance, showInstances } from '@wc3dev/render';
import { Group, InstancedMesh } from 'three/webgpu';
import { startGame } from '../../app/session.ts';
import { compileShaders, drawOnly } from '../../app/shader-stage.ts';
import { ArcaneCourtView } from '../../arcane/arcane-view.ts';
import { loadArcane } from '../../arcane/files.ts';
import type { MageDrill } from '../../arcane/mage-kit.ts';
import { MAGES } from '../../arcane/roster.ts';
import { BLD } from '../../buildings/buildings.ts';
import { ARCHMAGES, COURT_RANKS, isLord, isMage, LORDS, MAGE_IDS, MAGE_MOVES, type MageId } from '../../data/arcane.ts';
import { ARCANE, ARCANE_IDS, type ArcaneId, inArcane, isSpire } from '../../data/arcane-lab.ts';
import { LAB_PAGES } from '../../data/lab-pages.ts';
import { scorchReset } from '../../fire/scorch-view.ts';
import { SESSION } from '../../hud/state.ts';
import { CAM } from '../../render/camera.ts';
import { scene } from '../../render/render.ts';
import { command } from '../../sim/commands.ts';
import { standing } from '../../trees/tree-fall.ts';
import { addGuestView } from '../../units/guest-view.ts';
import { nightSnap } from '../../weather/night-view.ts';
import { siteMap, siteUpdate } from '../../world/site.ts';
import { button } from '../lab-compare.ts';
import { orbit, orbitAt, orbitSurface, pageLinks } from '../lab-orbit.ts';
import { toggleLabNight } from '../model-lab-fixture.ts';
import { emptyPlain, FIELD_MAP, onPlain, PLINTH } from '../sky/field-fixture.ts';
import { Estate } from './estate-fixture.ts';
import { CourtLedger } from './ledger-fixture.ts';
import {
  aimless,
  BATTLES,
  type Battle,
  type LabShot,
  offered,
  PLAIN_DRILLS,
  portrait,
  ROWS,
  TABS,
  type Tab,
} from './shots-fixture.ts';
import { CourtTrial } from './trial-fixture.ts';
import { TRIAL_AIMS, type TrialAim } from './waves-fixture.ts';

class ArcaneLab {
  private readonly root = document.createElement('section');
  private readonly shelf = document.createElement('div');
  private readonly drills = document.createElement('div');
  private readonly aims = document.createElement('div');
  private readonly count = document.createElement('span');
  private readonly tabs = new Map<Tab, HTMLButtonElement>();
  private readonly trial = new CourtTrial();
  private readonly ledger: CourtLedger;
  private readonly playing: HTMLButtonElement;
  private readonly half: HTMLButtonElement;
  private readonly at = { x: 0, z: 0, rise: 3 };
  private tab: Tab = 'all';
  private one: ArcaneId | '' = '';
  private battle: Battle | undefined;
  private drill: MageDrill = 'free';
  private aim: TrialAim = 'pack';
  private rate = 1;
  /** How far from the master the view of a fight looks. */
  private readonly lead = { x: 0, z: 0 };
  private readonly estate: Estate;
  private readonly view: ArcaneCourtView;

  constructor(estate: Estate, view: ArcaneCourtView) {
    this.estate = estate;
    this.view = view;
    const { root } = this;
    root.id = 'model-lab';
    document.body.append(root);
    this.ledger = new CourtLedger(root);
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
    tools.append(this.shelf, this.drills, this.aims, bar);
    for (const [key, name] of Object.entries(TRIAL_AIMS) as [TrialAim, string][])
      button(this.aims, name, () => {
        this.aim = key;
        this.again();
      }).dataset.aim = key;
    this.playing = button(bar, '暂停', () => this.speed(this.rate ? 0 : 1));
    this.half = button(bar, '半速', () => this.speed(this.rate === 0.5 ? 1 : 0.5));
    this.switches(bar);
    this.count.title = '当前显示的模型的三角面，不含场景、阴影和特效';
    bar.append(this.count);
    interceptKeys((e) => this.key(e.code));
  }
  private switches(bar: HTMLElement): void {
    button(bar, '昼夜', () => {
      toggleLabNight();
      nightSnap();
    });
    this.toggle(bar, '已占领', false, (on) => {
      this.estate.held = on;
    });
    button(bar, '启动', () => this.estate.wake()).title = '地标全力运转几秒';
    this.toggle(bar, '声音', Snd.on, () => Snd.toggle());
    this.toggle(bar, '特效', true, (on) => {
      this.view.effects = on;
    });
    this.toggle(bar, '统计', true, (on) => {
      this.ledger.on = on;
    });
    this.toggle(bar, '判定', false, (on) => {
      this.ledger.marks = on;
    });
    button(bar, '重置', () => this.again());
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
    CAM.dist = CAM.tdist = orbit.r;
  }
  private camera([x, z, rise, r, yaw, pitch]: LabShot): void {
    Object.assign(this.at, { x, z, rise });
    Object.assign(orbit, { r, yaw, pitch });
    this.look();
  }
  open(tab: Tab): void {
    this.tab = tab;
    for (const [k, b] of this.tabs) b.setAttribute('aria-pressed', String(k === tab));
    this.shelf.replaceChildren();
    button(this.shelf, '陈列', () => this.row());
    for (const b of BATTLES[tab] ?? []) button(this.shelf, b.name, () => this.row(b)).dataset.id = b.name;
    if (tab !== 'all')
      for (const id of inArcane(tab)) button(this.shelf, ARCANE[id].name, () => this.solo(id)).dataset.id = id;
    this.row();
  }
  private row(battle?: Battle): void {
    this.one = '';
    this.battle = battle;
    this.estate.row(battle ? (this.tab === 'all' ? 'hall' : '') : this.tab);
    this.again();
    this.camera(battle?.view ?? ROWS[this.tab]);
    const [m] = MAGES;
    if (battle && m) Object.assign(this.lead, { x: this.at.x - m.x, z: this.at.z - m.z });
    this.mark();
  }
  solo(id: ArcaneId): void {
    this.one = id;
    this.battle = undefined;
    this.estate.solo(id);
    if (isMage(id) && !this.known(id)) this.drill = 'free';
    this.again();
    const { x, z } = PLINTH;
    const { top } = ARCANE[id];
    if (isMage(id)) this.camera(portrait(id, this.drill));
    else if (isSpire(id)) this.camera(id === 'T07' ? [x + 9, z, 7, 76, 0.35, 0.34] : [x + 12, z, 4, 58, 0.35, 0.4]);
    else this.camera([x, z, top * 0.45, top * 1.7 + 3, 1.2, 0.26]);
    this.mark();
  }
  private known(id: MageId): boolean {
    return this.drill.startsWith('move') ? !!MAGE_MOVES[id][Number(this.drill.slice(4))] : offered(id, this.drill);
  }
  /** The round from its beginning, the field empty. */
  private again(): void {
    const { one, trial } = this;
    this.practice();
    if (this.battle) this.battle.run(trial);
    else if (!one) trial.muster(this.tab === 'all' ? ARCANE_IDS : inArcane(this.tab));
    else if (isMage(one)) trial.drill(one, this.drill, this.aim);
    else if (isSpire(one)) trial.tower(one, this.aim);
    else trial.clear();
    this.aims.hidden = !one || (isMage(one) ? aimless(one, this.drill) : !isSpire(one));
    for (const b of this.aims.children)
      b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.aim === this.aim));
  }
  /** What the one on the stage can practise. */
  private practice(): void {
    const { one, drills } = this;
    drills.replaceChildren();
    drills.hidden = !one || !isMage(one);
    if (!one || !isMage(one)) return;
    const offer = (key: MageDrill, name: string, note = ''): void => {
      const b = button(drills, name, () => {
        const near = aimless(one, this.drill);
        this.drill = key;
        this.again();
        if (aimless(one, key) !== near) this.camera(portrait(one, this.drill));
      });
      b.title = note;
      b.setAttribute('aria-pressed', String(key === this.drill));
    };
    offer('free', '自由作战');
    for (const [k, m] of MAGE_MOVES[one].entries()) offer(`move${k}`, m.name, m.note);
    for (const [key, name] of Object.entries(PLAIN_DRILLS) as [MageDrill, string][])
      if (key !== 'free' && offered(one, key)) offer(key, name);
  }
  /** The view keeps up with the master through the whole of a fight. */
  private follow(): void {
    const [m] = MAGES;
    if (!this.battle || !this.rate || !m || !isLord(m.id)) return;
    this.at.x += (m.x + this.lead.x - this.at.x) * 0.03;
    this.at.z += (m.z + this.lead.z - this.at.z) * 0.03;
    this.look();
  }
  private mark(): void {
    const now = this.one || this.battle?.name || '';
    for (const b of this.shelf.children)
      b.setAttribute('aria-pressed', String(((b as HTMLElement).dataset.id ?? '') === now));
  }
  step(): void {
    this.follow();
    this.ledger.draw();
    const n = this.view.company.triangles() + this.estate.triangles();
    const text = `${Math.round(n).toLocaleString('zh-CN')} 面`;
    if (this.count.textContent !== text) this.count.textContent = text;
  }
}
export async function openArcane(): Promise<(dt: number) => void> {
  await Promise.all([startGame(1, FIELD_MAP), loadArcane()]);
  command({ t: 'deputy', on: false });
  document.title = LAB_PAGES.arcane;
  void Snd.addAtlas(sfxSkyUrl, SFX_SKY);
  for (const t of standing.values()) if (onPlain(t.x, t.z)) for (const cell of t.cells) hideInstance(cell, t.id);
  emptyPlain();
  // no needles where the trees stood
  siteMap();
  siteUpdate(BLD);
  scorchReset();
  const view = new ArcaneCourtView();
  view.company.prepare([...MAGE_IDS, ...LORDS.slice(1)]);
  view.company.prepare([...ARCHMAGES, 'E05R'], true);
  view.company.prepare([...COURT_RANKS, ...COURT_RANKS]);
  const estate = new Estate();
  view.more = (l) => estate.draw(l);
  const all = new Group().add(estate.group, view.group);
  scene.add(all);
  // every pool shows one piece while the shaders are built
  const pools: InstancedMesh[] = [];
  view.group.traverse((o) => {
    if (o instanceof InstancedMesh) pools.push(o);
  });
  for (const o of pools) showInstances(o, 1);
  await compileShaders(drawOnly(all), () => new Promise<void>((done) => requestAnimationFrame(() => done())));
  for (const o of pools) showInstances(o, 0);
  const lab = new ArcaneLab(estate, view);
  addGuestView((gdt, a) => {
    estate.frame(gdt, a);
    view.frame(gdt, a);
  });
  const asked = decodeURIComponent(location.hash.slice(1));
  const id = ARCANE_IDS.find((k) => ARCANE[k].name === asked);
  lab.open(id ? ARCANE[id].zone : ((Object.keys(TABS) as Tab[]).find((k) => TABS[k] === asked) ?? 'all'));
  if (id) lab.solo(id);
  return () => lab.step();
}
