// The lab page 五大灾厄: each calamity by itself, its every move against a choice of targets, and the whole fight.
import { hideInstance, showInstances } from '@wc3dev/render';
import { InstancedMesh } from 'three/webgpu';
import { startGame } from '../../app/session.ts';
import { compileShaders, drawOnly } from '../../app/shader-stage.ts';
import sfxUrl from '../../assets/sfx/sfx-calamity.mp3?url';
import { SFX_CALAMITY } from '../../assets/sfx/sfx-calamity.ts';
import { Snd } from '../../audio/sound.ts';
import { BLD } from '../../buildings/buildings.ts';
import { loadCalamities } from '../../calamity/files.ts';
import { LENS, worldX, worldZ } from '../../calamity/lens.ts';
import { HUNTERS } from '../../calamity/roll.ts';
import { CalamityView } from '../../calamity/view.ts';
import type { CalamityId } from '../../data/calamity.ts';
import { NATURES } from '../../data/calamity-natures.ts';
import { LAB_PAGES } from '../../data/lab-pages.ts';
import { scorchReset } from '../../fire/scorch-view.ts';
import { CAM } from '../../render/camera.ts';
import { scene } from '../../render/render.ts';
import { command } from '../../sim/commands.ts';
import { standing } from '../../trees/tree-fall.ts';
import { GUEST_VIEW } from '../../units/guest-view.ts';
import { siteMap, siteUpdate } from '../../world/site.ts';
import { button } from '../lab-compare.ts';
import { keyed, LabFrame, markKey } from '../lab-frame.ts';
import { orbit, orbitAt } from '../lab-orbit.ts';
import { emptyPlain, FIELD_MAP, onPlain } from '../sky/field-fixture.ts';
import { DEN, Proving, QUARRY, QUIET, type TargetKey } from './arena-fixture.ts';
import { Ledger } from './ledger.ts';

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
  Fury: 7,
  Overload: 4,
  Beats: 21,
};
/** Calamities that have a second form to wake into. */
const WAKES: readonly CalamityId[] = ['N01', 'V12'];
const WOKEN: Partial<Record<CalamityId, CalamityId>> = { N01: 'N02', V12: 'V13' };

/** How high the camera looks at each, and how it sees it come out of its nest. */
const NIGHTFALL = { ahead: 16, rise: 19, r: 78, yaw: 0.8, pitch: 0.12 } as const;
const DESCENT = { ahead: 14, rise: 13, r: 74, yaw: 1.2, pitch: 0.16 } as const;
const STAGE = {
  M33: { rise: 6, near: 40, birth: { ahead: 22, rise: 6, r: 45, yaw: 1.1, pitch: 0.24 } },
  K24: { rise: 5.5, near: 31, birth: { ahead: 11, rise: 7, r: 50, yaw: 1, pitch: 0.19 } },
  N01: { rise: 8.5, near: 46, birth: NIGHTFALL },
  N02: { rise: 12, near: 62, birth: NIGHTFALL },
  V12: { rise: 9.5, near: 48, birth: DESCENT },
  V13: { rise: 11.5, near: 60, birth: DESCENT },
  R01: { rise: 7, near: 38, birth: { ahead: 26, rise: 12, r: 57, yaw: 1.05, pitch: 0.13 } },
} as const satisfies Record<CalamityId, object>;
interface Stand {
  name: string;
  id: CalamityId;
}
/** One shelf a calamity; the two that wake have both their forms on it. */
const SHELVES = Object.entries(
  Object.groupBy(
    (Object.keys(NATURES) as CalamityId[]).map((id): Stand => ({ name: NATURES[id].name, id })),
    (s) => s.name.split('·')[0],
  ),
).map(([name, items = []]) => ({ name, items }));
class CalamityLab {
  private readonly page = new LabFrame<Stand>(SHELVES, {
    look: () => this.look(),
    again: () => this.again(),
    choose: (s) => this.pick(s),
    effects: (on) => {
      this.view.effects = on;
    },
    marks: (on) => {
      this.ledger.reach = on;
    },
  });
  private readonly proving = new Proving();
  private readonly ledger: Ledger;
  private readonly view: CalamityView;
  private readonly at = { x: 0, z: 0, rise: 3 };
  private id: CalamityId = 'M33';
  private drill = 'free';
  private target: TargetKey = 'army';

  constructor(view: CalamityView) {
    this.view = view;
    const { root, states, aims } = this.page;
    this.ledger = new Ledger(root);
    button(states, '重新培育', () => this.again());
    button(states, '堵住或让开出口', () => this.proving.bar());
    button(states, '取消培育', () => this.proving.callOffBirth());
    for (const [key, name] of Object.entries(QUARRY) as [TargetKey, string][])
      keyed(aims, key, name, () => {
        this.target = key;
        this.again();
      });
  }
  /** Another calamity: its own row of moves, from the free fight on. */
  pick(stand: Stand): void {
    const { id } = stand;
    this.id = id;
    this.page.show(stand);
    this.page.moves.replaceChildren();
    for (const [key, name] of Object.entries(PLAIN)) this.move(key, name);
    for (const [key, { name, note }] of Object.entries(NATURES[id].moves)) this.move(key, name, note);
    if (WAKES.includes(id)) this.move('awaken', '觉醒', '生命过半时自行觉醒；这里直接演示变身');
    for (const [key, name] of Object.entries(LATER)) this.move(key, name);
    this.page.triangles(this.view.bodies[id].triangles);
    this.open('free');
  }
  private move(key: string, name: string, note = ''): void {
    keyed(this.page.moves, key, name, () => this.open(key), note);
  }
  asked(): void {
    this.pick(this.page.asked());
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
    if (this.id === 'V13' && drill === 'Banquet') return 84;
    if (drill === 'Beats') return 66;
    if (drill === 'Ram') return 62;
    if (this.id === 'R01') return 46;
    if (['N02', 'V13'].includes(this.id) || drill === 'Banquet') return 52;
    return this.id === 'V12' ? 44 : 38;
  }
  /** Where the camera looks from for a drill. */
  private frame(drill: string, quiet: boolean): void {
    // he outgrows the picture as he wakes
    const { rise, near, birth } = STAGE[(drill === 'awaken' && WOKEN[this.id]) || this.id];
    const { k } = LENS;
    if (drill === 'birth') {
      Object.assign(this.at, { x: DEN.x + birth.ahead * k, z: DEN.z, rise: birth.rise * k });
      Object.assign(orbit, { r: birth.r * k, yaw: birth.yaw, pitch: birth.pitch });
      return;
    }
    Object.assign(this.at, {
      x: DEN.x + (quiet ? 1 : this.id === 'V13' && drill === 'Banquet' ? 25 : (CLOSE[drill] ?? 11)) * k,
      z: DEN.z,
      rise: rise * k,
    });
    Object.assign(orbit, quiet ? { r: near * k, pitch: 0.26 } : { r: this.far(drill) * k, pitch: 0.5 }, { yaw: 0.45 });
  }
  private again(): void {
    this.proving.start(this.drill, this.target, this.id);
    const born = this.drill === 'birth';
    const { aims, moves, states } = this.page;
    aims.hidden = born || QUIET.includes(this.drill);
    states.hidden = !born;
    markKey(moves, this.drill);
    markKey(aims, this.target);
  }
  step(): void {
    const [m] = HUNTERS;
    // it covers a lot of ground: the camera goes with it, slowly
    if (m && !m.buried && (m.drill === 'free' || this.drill === 'walk')) {
      const ahead = this.drill === 'walk' ? 1 : 8;
      this.at.x += (worldX(m.x + Math.sin(m.yaw) * ahead) - this.at.x) * 0.02;
      this.at.z += (worldZ(m.z + Math.cos(m.yaw) * ahead) - this.at.z) * 0.02;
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
  lab.asked();
  return () => lab.step();
}
