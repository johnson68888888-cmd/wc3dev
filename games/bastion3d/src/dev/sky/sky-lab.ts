// The lab page 苍穹机械神庭: the whole faction in five zones, and every machine by itself on the stage.

import { hideInstance, showInstances } from '@wc3dev/render';
import { Group, InstancedMesh } from 'three/webgpu';
import { startGame } from '../../app/session.ts';
import { compileShaders, drawOnly } from '../../app/shader-stage.ts';
import sfxSkyUrl from '../../assets/sfx/sfx-sky.mp3?url';
import { SFX_SKY } from '../../assets/sfx/sfx-sky.ts';
import { Snd } from '../../audio/sound.ts';
import { BLD } from '../../buildings/buildings.ts';
import { LAB_PAGES } from '../../data/lab-pages.ts';
import { isForm } from '../../data/sky-boss.ts';
import { inZone, SKY, type SkyId, type SkyZone, SUPPLY, type Supply, ZONES } from '../../data/sky-lab.ts';
import { FORGE_SIZE, isUnit, UNIT, UNIT_IDS } from '../../data/sky-units.ts';
import { isTower } from '../../data/sky-war.ts';
import { scorchReset } from '../../fire/scorch-view.ts';
import { CAM } from '../../render/camera.ts';
import { scene } from '../../render/render.ts';
import { command } from '../../sim/commands.ts';
import { loadSky } from '../../sky/files.ts';
import { ForgeView } from '../../sky/forge-view.ts';
import { YARD } from '../../sky/yard.ts';
import { standing } from '../../trees/tree-fall.ts';
import { addGuestView } from '../../units/guest-view.ts';
import { siteMap, siteUpdate } from '../../world/site.ts';
import { button, toggle } from '../lab-compare.ts';
import { keyed, LabFrame, markKey } from '../lab-frame.ts';
import type { Shelf } from '../lab-nav.ts';
import { orbit, orbitAt } from '../lab-orbit.ts';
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

interface Stand {
  name: string;
  tab: Tab;
  one?: SkyId;
  battle?: boolean;
}
const SHELVES: readonly Shelf<Stand>[] = [
  { name: TABS.all, items: [{ name: TABS.all, tab: 'all' }] },
  ...(['boss', 'unit', 'hall', 'power', 'tower'] as const).map((tab) => ({
    name: TABS[tab],
    items: [{ name: '陈列', tab }, ...inZone(tab).map((one): Stand => ({ name: SKY[one].name, tab, one }))],
  })),
  {
    name: '实战',
    items: (Object.keys(TABS) as Tab[]).flatMap((tab): Stand[] => {
      const fight = BATTLES[tab];
      return fight ? [{ name: fight.name, tab, battle: true }] : [];
    }),
  },
];

class SkyLab {
  private readonly page = new LabFrame<Stand>(SHELVES, {
    look: () => this.look(),
    again: () => this.again(),
    choose: (s) => this.open(s),
    effects: (on) => {
      this.war.effects = on;
    },
    tally: (on) => {
      this.tally.on = on;
    },
    marks: (on) => {
      this.tally.reach = on;
    },
  });
  private readonly drills = new DrillBar(() => this.again());
  /** The company in its row, or in the field; the boss likewise. */
  private battle = false;
  private readonly range = new Range();
  private readonly tally: Tally;
  private readonly war: ForgeView;
  private aim: RangeAim = 'one';
  private readonly at = { x: 0, z: 0, rise: 3 };
  private readonly park: Park;
  private tab: Tab = 'all';
  private one: SkyId | '' = '';
  private supply: Supply = 'on';

  constructor(park: Park, war: ForgeView) {
    this.park = park;
    this.war = war;
    const { root, moves, aims, states } = this.page;
    this.tally = new Tally(root);
    moves.append(this.drills.root);
    for (const [key, name] of Object.entries(RANGE_AIMS) as [RangeAim, string][])
      keyed(aims, key, name, () => this.shoot(key));
    for (const [key, { name }] of Object.entries(SUPPLY) as [Supply, { name: string }][])
      keyed(states, key, name, () => this.feed(key));
    toggle(states, '已占领', false, (on) => {
      this.park.held = on;
    });
    button(states, '启动', () => {
      // doors open, the vault unlocks, the shrine wakes
      for (const w of YARD.works) w.act = 0;
      this.range.rouse();
    }).title = '宝库解锁、神庭唤醒';
    this.feed('on');
  }
  private feed(supply: Supply): void {
    this.supply = YARD.supply = supply;
    // the switches beside them keep their own state
    for (const b of this.page.states.querySelectorAll<HTMLElement>('[data-key]'))
      b.setAttribute('aria-pressed', String(b.dataset.key === supply));
  }
  private look(): void {
    const { at } = this;
    orbitAt(at.x, at.z, at.rise);
    CAM.tx = at.x;
    CAM.tz = at.z;
    CAM.dist = CAM.tdist = orbit.r;
  }
  private camera(x: number, z: number, rise: number, r: number, yaw: number, pitch: number): void {
    Object.assign(this.at, { x, z, rise });
    Object.assign(orbit, { r, yaw, pitch });
    this.look();
  }
  open(stand: Stand = this.page.asked()): void {
    this.tab = stand.tab;
    this.battle = !!stand.battle;
    this.page.show(stand);
    if (stand.one) this.solo(stand.one);
    else this.row();
    this.page.triangles(this.park.triangles());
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
    const { aims } = this.page;
    aims.hidden = !aimed && !(this.one && isTower(this.one));
    markKey(aims, this.aim);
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
  }
  private solo(id: SkyId): void {
    this.one = id;
    this.park.solo(id);
    this.again();
    const top = SKY[id].top * FORGE_SIZE;
    if (isTower(id)) this.camera(PLINTH.x + 7, PLINTH.z, 2, 21, 0.35, 0.34);
    else if (isForm(id)) this.camera(PLINTH.x + 7, PLINTH.z, id === 'J3' ? 6.5 : 3.8, id === 'J3' ? 44 : 32, 0.5, 0.36);
    else if (id === 'B03') this.camera(PLINTH.x + 7, PLINTH.z, 8, 46, 0.75, 0.3);
    else if (isUnit(id)) this.camera(PLINTH.x + 4, PLINTH.z, UNIT[id].high * 0.7, 9 + UNIT[id].body * 6, 0.45, 0.32);
    else if (id === 'P05') this.camera(PLINTH.x + 2, PLINTH.z + 5, 2, 34, 1.1, 0.42);
    else this.camera(PLINTH.x, PLINTH.z, top * 0.45, top * 1.5 + (id === 'P06' ? 14 : 6), 1.05, 0.3);
  }
  step(dt: number): void {
    this.park.frame(dt * this.page.rate, this.supply);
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
  addGuestView((gdt, a) => war.frame(gdt, a));
  lab.open();
  return (dt) => lab.step(dt);
}
