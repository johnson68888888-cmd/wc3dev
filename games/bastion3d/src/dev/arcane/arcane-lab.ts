// The lab page 万象奥庭: the whole court in its zones, every piece by itself, and its fights.

import { hideInstance, showInstances } from '@wc3dev/render';
import { Group, InstancedMesh } from 'three/webgpu';
import { startGame } from '../../app/session.ts';
import { compileShaders, drawOnly } from '../../app/shader-stage.ts';
import { ArcaneCourtView } from '../../arcane/arcane-view.ts';
import { loadArcane } from '../../arcane/files.ts';
import type { MageDrill } from '../../arcane/mage-kit.ts';
import { MAGES } from '../../arcane/roster.ts';
import sfxSkyUrl from '../../assets/sfx/sfx-sky.mp3?url';
import { SFX_SKY } from '../../assets/sfx/sfx-sky.ts';
import { Snd } from '../../audio/sound.ts';
import { BLD } from '../../buildings/buildings.ts';
import { ARCHMAGES, COURT_RANKS, isLord, isMage, LORDS, MAGE_IDS, MAGE_MOVES, type MageId } from '../../data/arcane.ts';
import { ARCANE, ARCANE_IDS, type ArcaneId, inArcane, isSpire } from '../../data/arcane-lab.ts';
import { LAB_PAGES } from '../../data/lab-pages.ts';
import { scorchReset } from '../../fire/scorch-view.ts';
import { CAM } from '../../render/camera.ts';
import { scene } from '../../render/render.ts';
import { command } from '../../sim/commands.ts';
import { standing } from '../../trees/tree-fall.ts';
import { addGuestView } from '../../units/guest-view.ts';
import { siteMap, siteUpdate } from '../../world/site.ts';
import { button, toggle } from '../lab-compare.ts';
import { keyed, LabFrame, markKey } from '../lab-frame.ts';
import type { Shelf } from '../lab-nav.ts';
import { orbit, orbitAt } from '../lab-orbit.ts';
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

interface Stand {
  name: string;
  tab: Tab;
  one?: ArcaneId;
  battle?: Battle;
}
const ZONE_TABS = (Object.keys(TABS) as Tab[]).filter((tab) => tab !== 'all');
const SHELVES: readonly Shelf<Stand>[] = [
  { name: TABS.all, items: [{ name: TABS.all, tab: 'all' }] },
  ...ZONE_TABS.map((tab) => ({
    name: TABS[tab],
    items: [{ name: '陈列', tab }, ...inArcane(tab).map((one): Stand => ({ name: ARCANE[one].name, tab, one }))],
  })),
  {
    name: '实战',
    items: (Object.keys(TABS) as Tab[]).flatMap((tab) =>
      (BATTLES[tab] ?? []).map((battle): Stand => ({ name: battle.name, tab, battle })),
    ),
  },
];

class ArcaneLab {
  private readonly page = new LabFrame<Stand>(SHELVES, {
    look: () => this.look(),
    again: () => this.again(),
    choose: (s) => this.open(s),
    effects: (on) => {
      this.view.effects = on;
    },
    tally: (on) => {
      this.ledger.on = on;
    },
    marks: (on) => {
      this.ledger.marks = on;
    },
  });
  private readonly trial = new CourtTrial();
  private readonly ledger: CourtLedger;
  private readonly at = { x: 0, z: 0, rise: 3 };
  private tab: Tab = 'all';
  private one: ArcaneId | '' = '';
  private battle: Battle | undefined;
  private drill: MageDrill = 'free';
  private aim: TrialAim = 'pack';
  /** How far from the master the view of a fight looks. */
  private readonly lead = { x: 0, z: 0 };
  private readonly estate: Estate;
  private readonly view: ArcaneCourtView;

  constructor(estate: Estate, view: ArcaneCourtView) {
    this.estate = estate;
    this.view = view;
    const { root, aims, states } = this.page;
    this.ledger = new CourtLedger(root);
    for (const [key, name] of Object.entries(TRIAL_AIMS) as [TrialAim, string][])
      keyed(aims, key, name, () => {
        this.aim = key;
        this.again();
      });
    toggle(states, '已占领', false, (on) => {
      this.estate.held = on;
    });
    button(states, '启动', () => this.estate.wake()).title = '地标全力运转几秒';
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
  open(stand: Stand = this.page.asked()): void {
    this.tab = stand.tab;
    this.page.show(stand);
    // only landmarks change hands and wake
    this.page.states.hidden = !['all', 'hall'].includes(stand.tab) || !!stand.battle;
    if (stand.one) this.solo(stand.one);
    else this.row(stand.battle);
  }
  private row(battle?: Battle): void {
    this.one = '';
    this.battle = battle;
    this.estate.row(battle ? (this.tab === 'all' ? 'hall' : '') : this.tab);
    this.again();
    this.camera(battle?.view ?? ROWS[this.tab]);
    const [m] = MAGES;
    if (battle && m) Object.assign(this.lead, { x: this.at.x - m.x, z: this.at.z - m.z });
  }
  private solo(id: ArcaneId): void {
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
    const { aims } = this.page;
    aims.hidden = !one || (isMage(one) ? aimless(one, this.drill) : !isSpire(one));
    markKey(aims, this.aim);
  }
  /** What the one on the stage can practise. */
  private practice(): void {
    const { one } = this;
    const drills = this.page.moves;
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
    if (!this.battle || !this.page.rate || !m || !isLord(m.id)) return;
    this.at.x += (m.x + this.lead.x - this.at.x) * 0.03;
    this.at.z += (m.z + this.lead.z - this.at.z) * 0.03;
    this.look();
  }
  step(): void {
    this.follow();
    this.ledger.draw();
    this.page.triangles(this.view.company.triangles() + this.estate.triangles());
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
  lab.open();
  return () => lab.step();
}
