// The calamities' fight on screen, drawn once a frame from the step's records. Everything seen through one lens is
// drawn together, with effect layers of its own: calamities of different scales never share a pool.
import * as T from 'three/webgpu';
import type { CalamityId } from '../data/calamity.ts';
import { CAM } from '../render/camera.ts';
import { inView } from '../render/in-view.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { SOLDIER_LIFT } from '../units/lift.ts';
import type { Soldier } from '../units/units.ts';
import { ARENA, type Omen } from './arena.ts';
import { Brood } from './brood.ts';
import type { Calamity } from './calamity.ts';
import type { CalamityBody } from './calamity-body.ts';
import { FallenEmperor } from './eclipse.ts';
import { EclipseBody } from './eclipse-view.ts';
import { BoneEmperor } from './emperor.ts';
import { drawMarks } from './emperor-show.ts';
import { EmperorBody } from './emperor-view.ts';
import { EngineGod } from './engine.ts';
import { EngineBody } from './engine-view.ts';
import { hearCalamities } from './heard.ts';
import { isOpenJaws, sunkBy } from './jaws-show.ts';
import { type Lens, ownX, ownZ, through, worldX, worldZ } from './lens.ts';
import { Pane, throughLens } from './lens-ink.ts';
import { Matriarch } from './matriarch.ts';
import { MatriarchBody } from './matriarch-view.ts';
import { inNest, LAIRS, type Nest } from './nest.ts';
import { type NestKind, NestView, nestKind } from './nest-show.ts';
import { drawOmens, holdPicture } from './omen-show.ts';
import { airOf } from './prey.ts';
import { HUNTERS } from './roll.ts';
import { SIGHT } from './sight.ts';
import { stilled } from './stilled.ts';
import { slabLift } from './uproot-show.ts';
import { PaleWidow } from './widow.ts';
import { WidowBody } from './widow-view.ts';

/** World metres round a body, a record of the fight and a nest within which something of it may be on screen. */
const BODY_R = 16;
const OMEN_R = 26;
const NEST_R = 24;
const at = (lens: Lens, p: { x: number; z: number }, r: number): boolean =>
  through(lens, () => SIGHT.sees(worldX(p.x), worldZ(p.z), r));
/** A nest that was found stays on the map while it stands. */
const found = (n: Nest): boolean =>
  SIGHT.knows(n.site) && through(n.lens, () => inView(worldX(n.x), worldZ(n.z), NEST_R));
const same = (a: Lens, b: Lens): boolean => a.k === b.k && a.x === b.x && a.z === b.z;
/** The effect layers of one lens. */
class Layer {
  readonly brood = new Brood();
  readonly pane = new Pane(this.brood.group);
  lens: Lens | undefined;
}
/** What is to be drawn through one lens this frame. */
interface Sight {
  lens: Lens;
  hunters: Calamity[];
  nests: Nest[];
  omens: Omen[];
}
export class CalamityView {
  readonly group = new T.Group();
  private readonly layers: Layer[] = [];
  private readonly matriarch = new MatriarchBody();
  private readonly emperor = new EmperorBody();
  private readonly eclipse = new EclipseBody();
  private readonly widow = new WidowBody();
  private readonly engine = new EngineBody();
  readonly bodies: Readonly<Record<CalamityId, CalamityBody>> = {
    M33: this.matriarch.body,
    K24: this.emperor.body,
    N01: this.eclipse.fallen,
    N02: this.eclipse.god,
    V12: this.widow.pale,
    V13: this.widow.crimson,
    R01: this.engine.body,
  };
  private readonly panes: Readonly<Record<NestKind, Pane>> = {
    M33: new Pane(this.matriarch.body.root),
    K24: new Pane(this.emperor.body.root),
    N01: new Pane(this.eclipse.group, this.eclipse.fallen.root, this.eclipse.god.root),
    V12: new Pane(this.widow.group, this.widow.pale.root, this.widow.crimson.root),
    R01: new Pane(this.engine.body.root),
  };
  private readonly nests = {} as Record<NestKind, { view: NestView; pane: Pane }>;
  /** Effects may be switched off to measure them. */
  effects = true;

  constructor() {
    SOLDIER_LIFT.begin = gatherLifts;
    for (const p of Object.values(this.panes)) this.group.add(p.group);
  }
  /** Adds the nests and the layers of `scales` lenses, one a step: a match draws frames in between. */
  *grow(scales = 1): Generator<undefined> {
    for (const kind of Object.keys(this.panes) as NestKind[]) {
      const view = new NestView(kind);
      const pane = new Pane(view.group);
      this.nests[kind] = { view, pane };
      this.group.add(pane.group);
      yield;
    }
    for (let i = 0; i < scales; i++) {
      this.layer();
      yield;
    }
  }
  private layer(): Layer {
    const layer = new Layer();
    this.layers.push(layer);
    this.group.add(layer.pane.group);
    return layer;
  }
  /** The layers that had this lens before, or some that nobody needs now. */
  private layerFor({ lens }: Sight, all: readonly Sight[]): Layer {
    const { layers } = this;
    const free = ({ lens: old }: Layer) => !old || !all.some((s) => same(s.lens, old));
    const found = layers.find((l) => l.lens && same(l.lens, lens)) ?? layers.find(free) ?? this.layer();
    found.lens = lens;
    return found;
  }
  private sights(): Sight[] {
    const all: Sight[] = [];
    const of = (lens: Lens): Sight => {
      let s = all.find((o) => same(o.lens, lens));
      if (!s) {
        s = { lens, hunters: [], nests: [], omens: [] };
        all.push(s);
      }
      return s;
    };
    for (const m of HUNTERS) if (at(m.hand.lens, m, m.den ? NEST_R : BODY_R)) of(m.hand.lens).hunters.push(m);
    for (const n of LAIRS) if (n.state !== 'none' && found(n)) of(n.lens).nests.push(n);
    for (const o of ARENA.omens) if (at(o.lens, o, OMEN_R)) of(o.lens).omens.push(o);
    return all;
  }
  private show(m: Calamity, gdt: number, a: number, lag: number, brood: Brood): void {
    if (m instanceof Matriarch) this.matriarch.show(m, gdt, a, lag);
    else if (m instanceof BoneEmperor) this.emperor.show(m, gdt, a, lag);
    else if (m instanceof FallenEmperor) this.eclipse.show(m, gdt, a, lag, brood);
    else if (m instanceof PaleWidow) this.widow.show(m, gdt, a, lag);
    else if (m instanceof EngineGod) this.engine.show(m, gdt, a, lag);
  }
  private breathe(m: Calamity, now: number, brood: Brood): void {
    if (m instanceof Matriarch) this.matriarch.breathe(brood, m, now);
    else if (m instanceof BoneEmperor) {
      this.emperor.breathe(brood, m);
      drawMarks(brood, now);
    } else if (m instanceof FallenEmperor) this.eclipse.breathe(brood, m);
    else if (m instanceof PaleWidow) this.widow.breathe(brood, m, now);
    else if (m instanceof EngineGod) this.engine.breathe(brood, m, now);
  }
  frame(gdt: number, a: number): void {
    const lag = (1 - a) / SIM_HZ;
    for (const b of Object.values(this.bodies)) b.root.visible = false;
    this.eclipse.hide();
    this.widow.hide();
    for (const { view } of Object.values(this.nests)) view.group.visible = false;
    const sights = this.sights();
    for (const l of this.layers) l.brood.group.visible = false;
    for (const s of sights) this.look(s, this.layerFor(s, sights), gdt, a, lag);
    holdPicture(ARENA.time - lag);
    hearCalamities(lag);
  }
  private look(sight: Sight, { brood, pane }: Layer, gdt: number, a: number, lag: number): void {
    const { lens, hunters, nests, omens } = sight;
    const panes = [pane];
    for (const m of hunters) panes.push(this.panes[nestKind(m.form)]);
    for (const n of nests) panes.push(this.nests[nestKind(n.id)].pane);
    const now = ARENA.time - lag;
    throughLens(lens, panes, () => {
      brood.begin(now, gdt, ownX(CAM.tx), ownZ(CAM.tz));
      for (const m of hunters) within(m, () => this.show(m, gdt, a, lag, brood));
      for (const n of nests) inNest(n, () => this.nests[nestKind(n.id)].view.frame(brood, now));
      if (this.effects) {
        drawOmens(brood, omens, now);
        for (const m of hunters) within(m, () => this.breathe(m, now, brood));
      }
      brood.group.visible = this.effects;
      brood.end();
    });
  }
}
/** Whoever is still in its nest is drawn with it. */
const within = (m: Calamity, draw: () => void): void => (m.den ? inNest(m.den, draw) : draw());
// A battle may carry hundreds of omens. Only jaws and elevated slabs displace a soldier.
const lifting: Omen[] = [];
function gatherLifts(): void {
  lifting.length = 0;
  for (const o of ARENA.omens) if (o.cut === undefined && (o.kind === 'jaws' || o.kind === 'uproot')) lifting.push(o);
  SOLDIER_LIFT.still = stilled();
  SOLDIER_LIFT.of = ARENA.lifts.size || lifting.length ? liftOf : undefined;
}
/** World metres a soldier is drawn above his ground, or in it. */
function liftOf(s: Soldier): number {
  const now = ARENA.time;
  let up = airOf(s, now);
  let deep = 0;
  for (const o of lifting) {
    const lens = o.lens;
    const x = lens.x + (s.x - lens.x) / lens.k;
    const z = lens.z + (s.z - lens.z) / lens.k;
    if (isOpenJaws(o)) deep = Math.max(deep, sunkBy(o, Math.hypot(x - o.x, z - o.z), now) * lens.k);
    else up = Math.max(up, slabLift(o, x, z, now) * lens.k);
  }
  return up - deep;
}
