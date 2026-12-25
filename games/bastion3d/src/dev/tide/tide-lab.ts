// The lab page 沉没王庭: the court and its landmarks on a beach, every move against the target one likes, two battles.
import { hideInstance } from '@wc3dev/render';
import { startGame } from '../../app/session.ts';
import { compileShaders, drawOnly } from '../../app/shader-stage.ts';
import { BLD } from '../../buildings/buildings.ts';
import { COURT_STATS } from '../../data/court-wild.ts';
import { LAB_PAGES } from '../../data/lab-pages.ts';
import { COURT_IDS, type CourtId } from '../../data/tide.ts';
import { ARMS, HALLS } from '../../data/tide-lab.ts';
import { scorchReset } from '../../fire/scorch-view.ts';
import { CAM } from '../../render/camera.ts';
import { scene } from '../../render/render.ts';
import { command } from '../../sim/commands.ts';
import { G } from '../../sim/game-state.ts';
import { loadTide } from '../../tide/files.ts';
import { HallKit } from '../../tide/halls.ts';
import { CourtView } from '../../tide/view.ts';
import { standing } from '../../trees/tree-fall.ts';
import { groundY } from '../../world/heights.ts';
import { siteMap, siteUpdate } from '../../world/site.ts';
import { button, toggle } from '../lab-compare.ts';
import { keyed, LabFrame, markKey } from '../lab-frame.ts';
import type { Shelf } from '../lab-nav.ts';
import { orbit, orbitAt } from '../lab-orbit.ts';
import { HallRow } from './hall-row.ts';
import { Rack } from './rack.ts';
import { Readout } from './readout.ts';
import { AIMS, bestTarget, type Round, roundsOf, SOLO, type Target } from './rounds.ts';
import { emptyShore, onSand, SHORE, SHORE_MAP } from './shore-fixture.ts';
import { surf } from './surf.ts';
import { Trial } from './trials-fixture.ts';
import { HEIGHTS, QUEEN, WHOLE_LANE } from './viewpoints.ts';

type Show =
  | { kind: 'all' | 'whale' | 'battle' | 'rival' }
  | { kind: 'one'; id: CourtId }
  | { kind: 'arm'; id: string }
  | { kind: 'hall'; id: string };
interface Tab {
  name: string;
  show: Show;
}
const SHELVES: readonly Shelf<Tab>[] = [
  { name: '全景', items: [{ name: '全景', show: { kind: 'all' } }] },
  {
    name: '王庭成员',
    items: [
      ...COURT_IDS.map((id): Tab => ({ name: COURT_STATS[id].name, show: { kind: 'one', id } })),
      { name: '葬潮冥鲲', show: { kind: 'whale' } },
    ],
  },
  { name: '地标', items: HALLS.map(({ id, name }): Tab => ({ name, show: { kind: 'hall', id } })) },
  { name: '武器', items: ARMS.map(({ id, name }): Tab => ({ name, show: { kind: 'arm', id } })) },
  {
    name: '实战',
    items: [
      { name: '群战', show: { kind: 'battle' } },
      { name: '女帝挑战', show: { kind: 'rival' } },
    ],
  },
];

class TideLab {
  private readonly page = new LabFrame<Tab>(SHELVES, {
    look: () => this.look(),
    again: () => {
      this.target = '';
      this.again();
    },
    choose: (tab) => this.open(tab),
    effects: (on) => {
      this.view.effects = on;
    },
    marks: (on) => {
      this.readout.on = on;
    },
  });
  private readonly trial = new Trial();
  private readonly readout: Readout;
  private readonly at = { x: 1, z: -40, rise: 3 };
  private show: Show = { kind: 'all' };
  private rounds: Round[] = [];
  private round = 0;
  private target: Target | '' = '';
  private home = 0;
  private until = Number.POSITIVE_INFINITY;

  private readonly view: CourtView;
  private readonly halls: HallRow;
  private readonly rack: Rack;

  constructor(view: CourtView, halls: HallRow, rack: Rack) {
    this.view = view;
    this.halls = halls;
    this.rack = rack;
    const { root, aims, states } = this.page;
    this.readout = new Readout(root);
    for (const [key, name] of Object.entries(AIMS))
      keyed(aims, key, name, () => {
        this.target = key as Target;
        this.start(this.round);
      });
    // what a landmark can do
    button(states, '转动宝库锁', () => this.halls.open());
    button(states, '激活石碑', () => this.halls.stir());
    toggle(states, '已占领', false, (on) => {
      this.halls.held = on;
    });
  }
  private look(): void {
    const { at } = this;
    orbitAt(at.x, at.z, at.rise);
    CAM.tx = at.x;
    CAM.tz = at.z;
    CAM.dist = CAM.tdist = Math.min(60, orbit.r);
    Object.assign(this.view.focus, { x: at.x, z: at.z });
  }
  /** Rounds without an enemy keep the actor in the middle; the others stay on the ground they are fought on. */
  private follow(dt: number): void {
    const m = this.trial.actor;
    if (this.show.kind !== 'one' || !m || !SOLO.has(this.rounds[this.round]?.key)) return;
    const k = Math.min(1, dt * 5);
    this.at.x += (m.s.x - this.at.x) * k;
    this.at.z += (m.s.z - this.at.z) * k;
    this.look();
  }
  private camera(x: number, z: number, rise: number, r: number, yaw: number, pitch: number): void {
    Object.assign(this.at, { x, z, rise });
    Object.assign(orbit, { r, yaw, pitch });
    this.look();
  }

  open(tab: Tab = this.page.asked()): void {
    const { show } = tab;
    const { moves, aims, states } = this.page;
    this.show = show;
    this.page.show(tab);
    states.hidden = show.kind !== 'all' && show.kind !== 'hall';
    this.view.freeWhale();
    this.rack.show(show.kind === 'arm' ? show.id : '');
    this.halls.named = show.kind === 'all' || show.kind === 'hall';
    moves.replaceChildren();
    aims.hidden = show.kind !== 'one';
    this.rounds = show.kind === 'one' ? roundsOf(show.id) : [];
    for (const [k, r] of this.rounds.entries())
      keyed(moves, String(k), r.name, () => {
        if (!this.page.rate) this.page.speed(1);
        this.target = '';
        this.start(k);
      });
    if (show.kind === 'one') {
      this.target = '';
      const r = HEIGHTS[show.id] ?? 0;
      this.camera(SHORE.x + 5 + r / 6, SHORE.z, 1.4 + r / 12, 17 + r * 0.75, 0, 0.42);
      this.home = this.at.x;
      this.start(2);
    } else this.scenery(show);
    if (!this.page.rate) this.page.speed(1);
  }
  private scenery(show: Show): void {
    this.until = Number.POSITIVE_INFINITY;
    this.page.note.textContent = '';
    if (show.kind === 'all') {
      this.trial.parade();
      this.camera(1, -38, 5, 50, 0, 0.36);
    } else if (show.kind === 'battle') {
      this.trial.battle();
      this.until = G.time + 55;
      this.camera(SHORE.x + 11, SHORE.z, 1, 40, 0, 0.82);
      this.page.note.textContent = '王庭与人类联军 对 三波尸潮';
    } else if (show.kind === 'rival') {
      this.trial.challenge();
      this.until = G.time + 60;
      this.camera(SHORE.x + 11, SHORE.z, 1.5, 36, 0, 0.7);
      this.page.note.textContent = '敌对女帝 对 44 名人类士兵';
    } else {
      this.trial.empty();
      if (show.kind === 'whale') this.camera(SHORE.x + 11, SHORE.z, 4.5, 27, 0.5, 0.2);
      if (show.kind === 'arm') this.camera(SHORE.x + 11, SHORE.z, 1.7, 6.5, 0.3, 0.12);
      const h = show.kind === 'hall' && HALLS.find((q) => q.id === show.id);
      if (h) this.camera(h.x, h.z, h.top * 0.42, h.top * 2.3, 0.35, 0.3);
    }
  }
  private start(k: number): void {
    const { show } = this;
    if (show.kind !== 'one') return;
    this.round = k;
    const round = this.rounds[k];
    const target = this.target || bestTarget(round.key);
    this.trial.play(show.id, round.key, target);
    this.until = G.time + round.seconds;
    this.page.note.textContent = round.note;
    if (!SOLO.has(round.key)) this.camera(this.home, SHORE.z, this.at.rise, orbit.r, orbit.yaw, orbit.pitch);
    if (show.id === 'QE' && !SOLO.has(round.key)) {
      const [x, z, rise, r] = round.key === 'depths' ? WHOLE_LANE : QUEEN;
      this.camera(x, z, rise, r, orbit.yaw, orbit.pitch);
    }
    markKey(this.page.moves, String(k));
    markKey(this.page.aims, target);
  }
  private again(): void {
    if (this.show.kind === 'one') this.start(this.round);
    else if (this.show.kind === 'battle' || this.show.kind === 'rival') this.scenery(this.show);
  }
  step(dt: number): void {
    this.trial.step();
    if (this.trial.decided) this.until = Math.min(this.until, G.time + 4);
    if (this.page.rate && G.time >= this.until) this.again();
    const run = dt * this.page.rate;
    this.halls.frame(run, this.view.spray);
    this.rack.turn(run);
    this.follow(dt);
    if (this.show.kind === 'whale')
      this.view.poseWhale(SHORE.x + 11, groundY(SHORE.x, SHORE.z) + 1.6, SHORE.z, Math.PI / 2, G.time, run);
    else if (this.show.kind === 'all') this.view.poseWhale(16, groundY(1, -33) - 1.2, -66, 1.35, G.time, run);
    this.readout.draw(this.trial.actor);
  }
}

export async function openTide(): Promise<(dt: number) => void> {
  await Promise.all([startGame(1, SHORE_MAP), loadTide()]);
  command({ t: 'deputy', on: false });
  document.title = LAB_PAGES.tide;
  for (const t of standing.values()) if (onSand(t.x, t.z)) for (const cell of t.cells) hideInstance(cell, t.id);
  emptyShore();
  // no needles where the trees stood
  siteMap();
  siteUpdate(BLD);
  scorchReset();
  const view = new CourtView();
  view.prepare([...COURT_IDS, 'T1', 'C2', 'PB', 'HB', 'JA']);
  const halls = new HallRow(new HallKit(view.spray.time));
  const rack = new Rack();
  const beach = surf(view.spray.time, 2, -42);
  beach.renderOrder = 0;
  scene.add(beach, halls.group, rack.group);
  const frame = () => new Promise<void>((done) => requestAnimationFrame(() => done()));
  for (const g of [view.group, halls.group, rack.group]) await compileShaders(drawOnly(g), frame);
  const lab = new TideLab(view, halls, rack);
  lab.open();
  return (dt) => lab.step(dt);
}
